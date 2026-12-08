-- Security & performance hardening (from Supabase advisors)

-- Pin search_path on trigger functions
alter function public.guard_locked_order_items() set search_path = public;
alter function public.touch_updated_at() set search_path = public;
alter function public.guard_stock_update() set search_path = public;

-- Trigger function is never meant to be called over the API
revoke execute on function public.log_opening_stock() from public, anon, authenticated;

-- Evaluate auth.uid() once per query, not once per row
drop policy if exists "read own memberships" on public.business_members;
create policy "read own memberships" on public.business_members
  for select using (user_id = (select auth.uid()) or public.is_member(business_id));

-- Indexes for foreign keys used in joins and lookups
create index if not exists customer_prices_product_idx   on public.customer_prices(product_id);
create index if not exists inbound_customer_idx          on public.inbound_messages(customer_id);
create index if not exists inbound_quotation_idx         on public.inbound_messages(quotation_id);
create index if not exists order_items_business_idx      on public.order_items(business_id);
create index if not exists order_items_product_idx       on public.order_items(product_id);
create index if not exists orders_customer_idx           on public.orders(customer_id);
create index if not exists orders_quotation_idx          on public.orders(quotation_id);
create index if not exists quotation_items_business_idx  on public.quotation_items(business_id);
create index if not exists quotation_items_product_idx   on public.quotation_items(product_id);
create index if not exists quotations_customer_idx       on public.quotations(customer_id);
create index if not exists quotations_order_idx          on public.quotations(order_id);
create index if not exists quotations_source_message_idx on public.quotations(source_message_id);
create index if not exists stock_movements_product_idx   on public.stock_movements(product_id);
