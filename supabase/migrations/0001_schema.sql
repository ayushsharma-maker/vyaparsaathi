-- VyaparSaathi core schema
-- Every business-owned row carries business_id and is protected by row-level security
-- through public.is_member(). Stock can only change through the functions in 0002.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Businesses & membership
-- ---------------------------------------------------------------------------
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  gstin text,
  state text not null default 'Rajasthan',
  state_code text not null default '08',
  city text,
  address text,
  phone text,
  email text,
  upi_id text,
  quote_prefix text not null default 'QT',
  order_prefix text not null default 'SO',
  quote_terms text default 'Prices valid for 7 days. Delivery within 2 working days. Unloading at customer site.',
  is_demo boolean not null default false,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.business_members (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff')),
  full_name text,
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index on public.business_members(user_id);

create table public.doc_counters (
  business_id uuid not null references public.businesses(id) on delete cascade,
  kind text not null,
  last_value int not null default 0,
  primary key (business_id, kind)
);

-- ---------------------------------------------------------------------------
-- Catalogue & inventory
-- ---------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  sku text,
  name text not null,
  brand text,
  category text not null default 'Hardware',
  unit text not null default 'pc',
  hsn text,
  gst_rate numeric(5,2) not null default 18 check (gst_rate in (0,5,12,18,28)),
  price numeric(12,2) not null check (price >= 0),
  cost_price numeric(12,2) check (cost_price >= 0),
  stock numeric(12,2) not null default 0,
  reorder_level numeric(12,2) not null default 0,
  image_url text,
  aliases text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.products(business_id);
create unique index products_sku_unique on public.products(business_id, lower(sku)) where sku is not null;

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  qty_change numeric(12,2) not null,
  balance_after numeric(12,2),
  reason text not null check (reason in ('opening','purchase','adjustment','order','order_cancelled','return')),
  ref_type text,
  ref_id uuid,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.stock_movements(business_id, product_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Customers & special pricing
-- ---------------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  contact_person text,
  phone text,
  email text,
  gstin text,
  city text,
  state text,
  state_code text,
  address text,
  credit_limit numeric(12,2) not null default 0,
  opening_balance numeric(12,2) not null default 0,
  notes text,
  created_at timestamptz not null default now()
);
create index on public.customers(business_id);

create table public.customer_prices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  price numeric(12,2) not null check (price >= 0),
  created_at timestamptz not null default now(),
  unique (customer_id, product_id)
);
create index on public.customer_prices(business_id);

-- ---------------------------------------------------------------------------
-- AI Order Desk inbox
-- ---------------------------------------------------------------------------
create table public.inbound_messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  channel text not null check (channel in ('whatsapp','text','voice','document','image')),
  sender_name text,
  sender_phone text,
  customer_id uuid references public.customers(id) on delete set null,
  raw_text text,
  file_path text,
  file_name text,
  file_mime text,
  extraction jsonb,
  ai_mode text check (ai_mode in ('live','demo')),
  status text not null default 'new' check (status in ('new','reviewed','converted','dismissed')),
  quotation_id uuid,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.inbound_messages(business_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Quotations & orders
-- ---------------------------------------------------------------------------
create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  number text not null,
  customer_id uuid not null references public.customers(id) on delete restrict,
  status text not null default 'draft' check (status in ('draft','sent','approved','converted','rejected')),
  valid_until date,
  notes text,
  place_of_supply text,
  is_interstate boolean not null default false,
  subtotal numeric(14,2) not null default 0,
  discount_total numeric(14,2) not null default 0,
  taxable_total numeric(14,2) not null default 0,
  cgst numeric(14,2) not null default 0,
  sgst numeric(14,2) not null default 0,
  igst numeric(14,2) not null default 0,
  tax_total numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  source_message_id uuid references public.inbound_messages(id) on delete set null,
  order_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, number)
);
create index on public.quotations(business_id, created_at desc);

create table public.quotation_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  quotation_id uuid not null references public.quotations(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  description text not null,
  hsn text,
  qty numeric(12,2) not null check (qty > 0),
  unit text not null,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  discount_pct numeric(5,2) not null default 0 check (discount_pct between 0 and 100),
  gst_rate numeric(5,2) not null default 18,
  taxable_amount numeric(14,2) not null,
  tax_amount numeric(14,2) not null,
  line_total numeric(14,2) not null,
  position int not null default 0
);
create index on public.quotation_items(quotation_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  number text not null,
  customer_id uuid not null references public.customers(id) on delete restrict,
  quotation_id uuid references public.quotations(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','confirmed','packed','dispatched','delivered','cancelled')),
  stock_deducted boolean not null default false,
  stock_deducted_at timestamptz,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','partial','paid')),
  amount_paid numeric(14,2) not null default 0,
  expected_delivery date,
  notes text,
  place_of_supply text,
  is_interstate boolean not null default false,
  subtotal numeric(14,2) not null default 0,
  discount_total numeric(14,2) not null default 0,
  taxable_total numeric(14,2) not null default 0,
  cgst numeric(14,2) not null default 0,
  sgst numeric(14,2) not null default 0,
  igst numeric(14,2) not null default 0,
  tax_total numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, number)
);
create index on public.orders(business_id, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  description text not null,
  hsn text,
  qty numeric(12,2) not null check (qty > 0),
  unit text not null,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  discount_pct numeric(5,2) not null default 0 check (discount_pct between 0 and 100),
  gst_rate numeric(5,2) not null default 18,
  taxable_amount numeric(14,2) not null,
  tax_amount numeric(14,2) not null,
  line_total numeric(14,2) not null,
  position int not null default 0
);
create index on public.order_items(order_id);

alter table public.quotations add constraint quotations_order_fk foreign key (order_id) references public.orders(id) on delete set null;
alter table public.inbound_messages add constraint inbound_quotation_fk foreign key (quotation_id) references public.quotations(id) on delete set null;

-- ---------------------------------------------------------------------------
-- Membership helper + RLS
-- ---------------------------------------------------------------------------
create or replace function public.is_member(bid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.business_members m where m.business_id = bid and m.user_id = auth.uid());
$$;

alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.doc_counters enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;
alter table public.customers enable row level security;
alter table public.customer_prices enable row level security;
alter table public.inbound_messages enable row level security;
alter table public.quotations enable row level security;
alter table public.quotation_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "members read business" on public.businesses for select using (public.is_member(id));
create policy "members update business" on public.businesses for update using (public.is_member(id)) with check (public.is_member(id));
create policy "read own memberships" on public.business_members for select using (user_id = auth.uid() or public.is_member(business_id));

-- Generic member policies for business-owned tables
do $$
declare t text;
begin
  foreach t in array array['products','customers','customer_prices','inbound_messages','quotations','quotation_items','orders','order_items'] loop
    execute format('create policy "members select" on public.%I for select using (public.is_member(business_id))', t);
    execute format('create policy "members insert" on public.%I for insert with check (public.is_member(business_id))', t);
    execute format('create policy "members update" on public.%I for update using (public.is_member(business_id)) with check (public.is_member(business_id))', t);
    execute format('create policy "members delete" on public.%I for delete using (public.is_member(business_id))', t);
  end loop;
end $$;
-- Stock history is append-only and written by functions only
create policy "members select" on public.stock_movements for select using (public.is_member(business_id));

-- updated_at
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
create trigger quotations_touch before update on public.quotations for each row execute function public.touch_updated_at();
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();
