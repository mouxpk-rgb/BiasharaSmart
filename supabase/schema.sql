-- BiasharaSmart core database

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references auth.users(id),
  currency_code text not null default 'KES',
  country_code text not null default 'KE',
  timezone text not null default 'Africa/Nairobi',
  created_at timestamptz not null default now()
);

create table public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner'
    check (role in ('owner', 'admin', 'cashier')),
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  category text,
  buying_price numeric(12,2) not null default 0 check (buying_price >= 0),
  selling_price numeric(12,2) not null default 0 check (selling_price >= 0),
  stock numeric(12,3) not null default 0 check (stock >= 0),
  low_stock numeric(12,3) not null default 0 check (low_stock >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  created_at timestamptz not null default now()
);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  receipt_number text not null,
  customer_id uuid references public.customers(id) on delete set null,
  sold_at timestamptz not null default now(),
  payment_method text not null default 'Cash'
    check (payment_method in ('Cash', 'M-Pesa', 'Card', 'Credit', 'Other')),
  subtotal numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  unique (business_id, receipt_number)
);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  quantity numeric(12,3) not null check (quantity > 0),
  line_total numeric(12,2) not null check (line_total >= 0)
);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  movement_type text not null
    check (movement_type in ('purchase', 'sale', 'adjustment', 'return')),
  quantity_change numeric(12,3) not null check (quantity_change <> 0),
  note text,
  created_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  description text not null,
  category text,
  amount numeric(12,2) not null check (amount > 0),
  expense_date date not null default current_date,
  created_at timestamptz not null default now()
);

-- Check whether the signed-in user belongs to a business.
create or replace function public.is_business_member(check_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.business_members
    where business_id = check_business_id
      and user_id = (select auth.uid())
  );
$$;

-- Enable Row Level Security.
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.expenses enable row level security;

-- Business access policies.
create policy "Owners and members can view their businesses"
on public.businesses for select to authenticated
using (
  owner_id = (select auth.uid())
  or public.is_business_member(id)
);

create policy "Owners can update their businesses"
on public.businesses for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Authenticated users can create businesses"
on public.businesses for insert to authenticated
with check (owner_id = (select auth.uid()));

create policy "Members can view business memberships"
on public.business_members for select to authenticated
using (
  user_id = (select auth.uid())
  or public.is_business_member(business_id)
);

create or replace function public.is_business_owner(check_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.businesses
    where id = check_business_id
      and owner_id = (select auth.uid())
  );
$$;

create policy "Owners can add their own membership"
on public.business_members for insert to authenticated
with check (
  user_id = (select auth.uid())
  and public.is_business_owner(business_id)
);

-- Product access policies.
create policy "Business members can view products"
on public.products for select to authenticated
using (public.is_business_member(business_id));

create policy "Business members can add products"
on public.products for insert to authenticated
with check (public.is_business_member(business_id));

create policy "Business members can update products"
on public.products for update to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "Business members can delete products"
on public.products for delete to authenticated
using (public.is_business_member(business_id));

-- Customer access policies.
create policy "Business members can manage customers"
on public.customers for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

-- Sales access policies.
create policy "Business members can manage sales"
on public.sales for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

-- Sale item access follows the sale's business.
create policy "Business members can manage sale items"
on public.sale_items for all to authenticated
using (
  exists (
    select 1 from public.sales
    where id = sale_id
      and public.is_business_member(business_id)
  )
)
with check (
  exists (
    select 1 from public.sales
    where id = sale_id
      and public.is_business_member(business_id)
  )
);

-- Stock movement access policies.
create policy "Business members can manage stock movements"
on public.stock_movements for all to authenticated
using (public.is_business_member(business_id))
with check (
  public.is_business_member(business_id)
  and exists (
    select 1 from public.products
    where id = product_id
      and business_id = stock_movements.business_id
  )
);

-- Expense access policies.
create policy "Business members can manage expenses"
on public.expenses for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

-- Allow authenticated users to use the Data API.
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.businesses,
  public.business_members,
  public.products,
  public.customers,
  public.sales,
  public.sale_items,
  public.stock_movements,
  public.expenses
to authenticated;

grant execute on function public.is_business_member(uuid) to authenticated;
\ngrant execute on function public.is_business_owner(uuid) to authenticated;\n