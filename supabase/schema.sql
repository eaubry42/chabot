create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  created_at timestamptz not null default now()
);

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku text unique,
  category_id uuid references categories(id),
  supplier_id uuid references suppliers(id),
  quantity numeric not null default 0,
  minimum_quantity numeric not null default 0,
  order_quantity numeric not null default 0,
  unit text not null default 'unités',
  created_at timestamptz not null default now()
);

create table if not exists stock_movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items(id),
  movement_type text not null check (movement_type in ('in', 'out')),
  quantity numeric not null,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references suppliers(id),
  status text not null default 'draft' check (status in ('draft', 'approved', 'sent', 'received', 'cancelled')),
  approved_at timestamptz,
  approved_at timestamptz,
  sent_at timestamptz,
  received_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists order_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  item_id uuid not null references items(id),
  quantity numeric not null,
  created_at timestamptz not null default now()
);

-- Organisations and user profiles
create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid references organizations(id) on delete set null,
  full_name text,
  role text not null default 'member' check (role in ('admin', 'member')),
  created_at timestamptz not null default now()
);

alter table categories enable row level security;
alter table suppliers enable row level security;
alter table items enable row level security;
alter table stock_movements enable row level security;
alter table orders enable row level security;
alter table order_lines enable row level security;
alter table organizations enable row level security;
alter table profiles enable row level security;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  organization_id uuid;
  organization_name text;
  full_name text;
begin
  organization_name := coalesce(nullif(NEW.raw_user_meta_data->>'organization_name', ''), 'Mon établissement');
  full_name := nullif(NEW.raw_user_meta_data->>'full_name', '');

  insert into public.organizations (name, owner_id)
  values (organization_name, NEW.id)
  returning id into organization_id;

  insert into public.profiles (id, organization_id, full_name, role)
  values (NEW.id, organization_id, full_name, 'admin');

  return NEW;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.user_organization_id()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select organization_id from public.profiles where id = auth.uid();
$$;

-- Link every business table to an organization.
alter table categories add column if not exists organization_id uuid references organizations(id) on delete cascade;
alter table suppliers add column if not exists organization_id uuid references organizations(id) on delete cascade;
alter table items add column if not exists organization_id uuid references organizations(id) on delete cascade;
alter table stock_movements add column if not exists organization_id uuid references organizations(id) on delete cascade;
alter table orders add column if not exists organization_id uuid references organizations(id) on delete cascade;

-- Profile and organization policies
create policy "Users can read their organization" on organizations
  for select using (id = public.user_organization_id() or owner_id = auth.uid());

create policy "Organization admins can update their organization" on organizations
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "Users can read their profile" on profiles
  for select using (id = auth.uid() or organization_id = public.user_organization_id());

create policy "Users can update their profile" on profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Business table policies
create policy "Organization categories select" on categories
  for select using (organization_id = public.user_organization_id());
create policy "Organization categories insert" on categories
  for insert with check (organization_id = public.user_organization_id());
create policy "Organization categories update" on categories
  for update using (organization_id = public.user_organization_id()) with check (organization_id = public.user_organization_id());
create policy "Organization categories delete" on categories
  for delete using (organization_id = public.user_organization_id());

create policy "Organization suppliers select" on suppliers
  for select using (organization_id = public.user_organization_id());
create policy "Organization suppliers insert" on suppliers
  for insert with check (organization_id = public.user_organization_id());
create policy "Organization suppliers update" on suppliers
  for update using (organization_id = public.user_organization_id()) with check (organization_id = public.user_organization_id());
create policy "Organization suppliers delete" on suppliers
  for delete using (organization_id = public.user_organization_id());

create policy "Organization items select" on items
  for select using (organization_id = public.user_organization_id());
create policy "Organization items insert" on items
  for insert with check (organization_id = public.user_organization_id());
create policy "Organization items update" on items
  for update using (organization_id = public.user_organization_id()) with check (organization_id = public.user_organization_id());
create policy "Organization items delete" on items
  for delete using (organization_id = public.user_organization_id());

create policy "Organization stock movements select" on stock_movements
  for select using (organization_id = public.user_organization_id());
create policy "Organization stock movements insert" on stock_movements
  for insert with check (organization_id = public.user_organization_id());
create policy "Organization stock movements update" on stock_movements
  for update using (organization_id = public.user_organization_id()) with check (organization_id = public.user_organization_id());
create policy "Organization stock movements delete" on stock_movements
  for delete using (organization_id = public.user_organization_id());

create policy "Organization orders select" on orders
  for select using (organization_id = public.user_organization_id());
create policy "Organization orders insert" on orders
  for insert with check (organization_id = public.user_organization_id());
create policy "Organization orders update" on orders
  for update using (organization_id = public.user_organization_id()) with check (organization_id = public.user_organization_id());
create policy "Organization orders delete" on orders
  for delete using (organization_id = public.user_organization_id());

create policy "Organization order lines select" on order_lines
  for select using (exists (select 1 from public.orders where orders.id = order_lines.order_id and orders.organization_id = public.user_organization_id()));
create policy "Organization order lines insert" on order_lines
  for insert with check (exists (select 1 from public.orders where orders.id = order_lines.order_id and orders.organization_id = public.user_organization_id()));
create policy "Organization order lines update" on order_lines
  for update using (exists (select 1 from public.orders where orders.id = order_lines.order_id and orders.organization_id = public.user_organization_id())) with check (exists (select 1 from public.orders where orders.id = order_lines.order_id and orders.organization_id = public.user_organization_id()));
create policy "Organization order lines delete" on order_lines
  for delete using (exists (select 1 from public.orders where orders.id = order_lines.order_id and orders.organization_id = public.user_organization_id()));

create or replace function public.record_stock_movement(
  p_item_id uuid,
  p_movement_type text,
  p_quantity numeric,
  p_note text default null
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_quantity numeric;
  v_new_quantity numeric;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_movement_type not in ('in', 'out') then raise exception 'Invalid movement type'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'Movement quantity must be greater than zero'; end if;

  v_org_id := public.user_organization_id();

  select quantity into v_quantity
  from public.items
  where id = p_item_id and organization_id = v_org_id
  for update;

  if not found then raise exception 'Item not found'; end if;

  if p_movement_type = 'in' then
    v_new_quantity := v_quantity + p_quantity;
  else
    v_new_quantity := v_quantity - p_quantity;
    if v_new_quantity < 0 then raise exception 'Insufficient stock'; end if;
  end if;

  update public.items set quantity = v_new_quantity
  where id = p_item_id and organization_id = v_org_id;

  insert into public.stock_movements (item_id, organization_id, movement_type, quantity, note)
  values (p_item_id, v_org_id, p_movement_type, p_quantity, nullif(trim(p_note), ''));

  return v_new_quantity;
end;
$$;

revoke all on function public.record_stock_movement(uuid, text, numeric, text) from public;
grant execute on function public.record_stock_movement(uuid, text, numeric, text) to authenticated;

alter table orders add column if not exists organization_id uuid references organizations(id) on delete cascade;

alter table categories drop constraint if exists categories_name_key;
create unique index if not exists categories_org_name_unique
  on categories (organization_id, name);
create unique index if not exists suppliers_org_name_unique
  on suppliers (organization_id, name);
