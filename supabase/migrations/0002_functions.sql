-- Business functions. All stock changes go through here so they are atomic,
-- recorded in stock_movements and never applied twice.

-- ---------------------------------------------------------------------------
-- Stock guard: direct UPDATEs of products.stock are rejected
-- ---------------------------------------------------------------------------
create or replace function public.guard_stock_update() returns trigger language plpgsql as $$
begin
  if new.stock is distinct from old.stock and coalesce(current_setting('vs.stock_ok', true), '') <> 'on' then
    raise exception 'Stock can only be changed through a stock adjustment or an order' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger products_guard_stock before update on public.products for each row execute function public.guard_stock_update();

create or replace function public.log_opening_stock() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.stock <> 0 then
    insert into public.stock_movements(business_id, product_id, qty_change, balance_after, reason, note, created_by)
    values (new.business_id, new.id, new.stock, new.stock, 'opening', 'Opening stock', auth.uid());
  end if;
  return new;
end $$;
create trigger products_opening_stock after insert on public.products for each row execute function public.log_opening_stock();

-- Items of an order whose stock is already deducted cannot be changed
create or replace function public.guard_locked_order_items() returns trigger language plpgsql as $$
declare locked boolean;
begin
  -- Allow the FK "on delete set null" when a product is removed from the catalogue
  if tg_op = 'UPDATE' and new.product_id is null and old.product_id is not null
     and new.qty = old.qty and new.unit_price = old.unit_price and new.gst_rate = old.gst_rate then
    return new;
  end if;
  select stock_deducted into locked from public.orders where id = coalesce(new.order_id, old.order_id);
  if locked then
    raise exception 'This order is already confirmed and its stock deducted. Cancel it to make changes.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
create trigger order_items_guard before insert or update or delete on public.order_items for each row execute function public.guard_locked_order_items();

-- ---------------------------------------------------------------------------
-- Document numbers
-- ---------------------------------------------------------------------------
create or replace function public.next_doc_number(p_business uuid, p_kind text)
returns text language plpgsql security definer set search_path = public as $$
declare v int; prefix text;
begin
  if not public.is_member(p_business) and auth.uid() is not null then
    raise exception 'Not allowed';
  end if;
  insert into public.doc_counters(business_id, kind, last_value) values (p_business, p_kind, 1)
  on conflict (business_id, kind) do update set last_value = public.doc_counters.last_value + 1
  returning last_value into v;
  select case when p_kind = 'quotation' then quote_prefix else order_prefix end into prefix from public.businesses where id = p_business;
  return prefix || '-' || lpad(v::text, 4, '0');
end $$;

-- ---------------------------------------------------------------------------
-- Manual stock adjustment
-- ---------------------------------------------------------------------------
create or replace function public.adjust_stock(p_product uuid, p_change numeric, p_reason text, p_note text default null)
returns numeric language plpgsql security definer set search_path = public as $$
declare p record; new_balance numeric;
begin
  select * into p from public.products where id = p_product for update;
  if not found or not public.is_member(p.business_id) then raise exception 'Product not found'; end if;
  if p_reason not in ('purchase','adjustment','return') then raise exception 'Invalid reason'; end if;
  if p_change = 0 then raise exception 'Change cannot be zero'; end if;
  new_balance := p.stock + p_change;
  if new_balance < 0 then raise exception 'Stock cannot go below zero (current: %)', p.stock; end if;
  perform set_config('vs.stock_ok', 'on', true);
  update public.products set stock = new_balance where id = p_product;
  perform set_config('vs.stock_ok', 'off', true);
  insert into public.stock_movements(business_id, product_id, qty_change, balance_after, reason, note, created_by)
  values (p.business_id, p_product, p_change, new_balance, p_reason, p_note, auth.uid());
  return new_balance;
end $$;

-- ---------------------------------------------------------------------------
-- Order status transitions with exactly-once stock deduction
-- ---------------------------------------------------------------------------
create or replace function public.set_order_status(p_order uuid, p_status text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o record; it record; prod record; short text := '';
begin
  if p_status not in ('pending','confirmed','packed','dispatched','delivered','cancelled') then
    raise exception 'Unknown status %', p_status;
  end if;
  select * into o from public.orders where id = p_order for update;
  if not found or not public.is_member(o.business_id) then raise exception 'Order not found'; end if;
  if o.status = 'cancelled' then raise exception 'This order is cancelled and cannot be changed'; end if;

  perform set_config('vs.stock_ok', 'on', true);

  -- Deduct once, on the first move into a confirmed-or-later stage
  if p_status in ('confirmed','packed','dispatched','delivered') and not o.stock_deducted then
    for it in select product_id, sum(qty) qty from public.order_items where order_id = p_order and product_id is not null group by product_id loop
      select * into prod from public.products where id = it.product_id for update;
      if prod.stock < it.qty then
        short := short || format('%s (need %s, have %s); ', prod.name, it.qty, prod.stock);
      end if;
    end loop;
    if short <> '' then
      raise exception 'Not enough stock: %', short using errcode = 'P0001';
    end if;
    for it in select product_id, sum(qty) qty from public.order_items where order_id = p_order and product_id is not null group by product_id loop
      update public.products set stock = stock - it.qty where id = it.product_id returning * into prod;
      insert into public.stock_movements(business_id, product_id, qty_change, balance_after, reason, ref_type, ref_id, note, created_by)
      values (o.business_id, it.product_id, -it.qty, prod.stock, 'order', 'order', p_order, 'Order ' || o.number, auth.uid());
    end loop;
    update public.orders set stock_deducted = true, stock_deducted_at = now() where id = p_order;
  end if;

  -- Cancelling restores stock that was deducted
  if p_status = 'cancelled' and o.stock_deducted then
    for it in select product_id, sum(qty) qty from public.order_items where order_id = p_order and product_id is not null group by product_id loop
      update public.products set stock = stock + it.qty where id = it.product_id returning * into prod;
      insert into public.stock_movements(business_id, product_id, qty_change, balance_after, reason, ref_type, ref_id, note, created_by)
      values (o.business_id, it.product_id, it.qty, prod.stock, 'order_cancelled', 'order', p_order, 'Order ' || o.number || ' cancelled', auth.uid());
    end loop;
    update public.orders set stock_deducted = false where id = p_order;
  end if;

  if p_status = 'pending' and o.stock_deducted then
    raise exception 'Stock for this order is already deducted. Cancel the order instead of moving it back to pending.';
  end if;

  perform set_config('vs.stock_ok', 'off', true);
  update public.orders set status = p_status where id = p_order;
  return jsonb_build_object('id', p_order, 'status', p_status);
end $$;

-- ---------------------------------------------------------------------------
-- Quotation -> order (atomic, cannot be converted twice)
-- ---------------------------------------------------------------------------
create or replace function public.convert_quotation(p_quote uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare q record; new_id uuid; num text;
begin
  select * into q from public.quotations where id = p_quote for update;
  if not found or not public.is_member(q.business_id) then raise exception 'Quotation not found'; end if;
  if q.status = 'converted' then raise exception 'This quotation is already converted to order'; end if;
  if q.status = 'rejected' then raise exception 'A rejected quotation cannot be converted'; end if;
  if not exists (select 1 from public.quotation_items where quotation_id = p_quote) then raise exception 'Quotation has no items'; end if;

  num := public.next_doc_number(q.business_id, 'order');
  insert into public.orders(business_id, number, customer_id, quotation_id, status, notes, place_of_supply, is_interstate,
    subtotal, discount_total, taxable_total, cgst, sgst, igst, tax_total, total, created_by, expected_delivery)
  values (q.business_id, num, q.customer_id, q.id, 'pending', q.notes, q.place_of_supply, q.is_interstate,
    q.subtotal, q.discount_total, q.taxable_total, q.cgst, q.sgst, q.igst, q.tax_total, q.total, auth.uid(), current_date + 2)
  returning id into new_id;

  insert into public.order_items(business_id, order_id, product_id, description, hsn, qty, unit, unit_price, discount_pct, gst_rate, taxable_amount, tax_amount, line_total, position)
  select business_id, new_id, product_id, description, hsn, qty, unit, unit_price, discount_pct, gst_rate, taxable_amount, tax_amount, line_total, position
  from public.quotation_items where quotation_id = p_quote;

  update public.quotations set status = 'converted', order_id = new_id where id = p_quote;
  return new_id;
end $$;

-- ---------------------------------------------------------------------------
-- Onboarding
-- ---------------------------------------------------------------------------
create or replace function public.create_business(
  p_name text, p_gstin text, p_state text, p_state_code text, p_city text,
  p_address text, p_phone text, p_owner_name text, p_with_demo boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare bid uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if exists (select 1 from public.business_members where user_id = auth.uid()) then
    raise exception 'You already have a business set up';
  end if;
  insert into public.businesses(name, gstin, state, state_code, city, address, phone, is_demo, created_by)
  values (p_name, nullif(p_gstin,''), p_state, p_state_code, p_city, p_address, p_phone, p_with_demo, auth.uid())
  returning id into bid;
  insert into public.business_members(business_id, user_id, role, full_name) values (bid, auth.uid(), 'owner', p_owner_name);
  if p_with_demo then perform public.seed_demo_data(bid); end if;
  return bid;
end $$;

