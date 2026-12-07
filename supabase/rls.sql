-- Migration RLS and organization linkage for StockFlow

alter table public.categories enable row level security;
alter table public.suppliers enable row level security;
alter table public.items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.orders enable row level security;
alter table public.order_lines enable row level security;
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;

alter table public.categories add column if not exists organization_id uuid references public.organizations(id) on delete cascade;
alter table public.suppliers add column if not exists organization_id uuid references public.organizations(id) on delete cascade;
alter table public.items add column if not exists organization_id uuid references public.organizations(id) on delete cascade;
alter table public.stock_movements add column if not exists organization_id uuid references public.organizations(id) on delete cascade;
alter table public.orders add column if not exists organization_id uuid references public.organizations(id) on delete cascade;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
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
  values (NEW.id, organization_id, full_name, 'admin')
  on conflict (id) do update
    set organization_id = excluded.organization_id,
        full_name = coalesce(profiles.full_name, excluded.full_name),
        role = coalesce(profiles.role, excluded.role);

  return NEW;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Backfill existing users created before this migration.
do $$
declare
  auth_user record;
  organization_id uuid;
begin
  for auth_user in
    select id, raw_user_meta_data
    from auth.users
  loop
    select p.organization_id into organization_id
    from public.profiles p
    where p.id = auth_user.id;

    if organization_id is null then
      select o.id into organization_id
      from public.organizations o
      where o.owner_id = auth_user.id
      order by o.created_at asc
      limit 1;

      if organization_id is null then
        insert into public.organizations (name, owner_id)
        values (
          coalesce(nullif(auth_user.raw_user_meta_data->>'organization_name', ''), 'Mon établissement'),
          auth_user.id
        )
        returning id into organization_id;
      end if;

      insert into public.profiles (id, organization_id, full_name, role)
      values (
        auth_user.id,
        organization_id,
        nullif(auth_user.raw_user_meta_data->>'full_name', ''),
        'admin'
      )
      on conflict (id) do update
        set organization_id = excluded.organization_id,
            full_name = coalesce(profiles.full_name, excluded.full_name);
    end if;
  end loop;
end;
$$;

create or replace function public.ensure_current_profile()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  organization_id uuid;
  organization_name text;
  full_name text;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select p.organization_id into organization_id
  from public.profiles p
  where p.id = current_user_id;

  if organization_id is not null then
    return organization_id;
  end if;

  select coalesce(nullif(u.raw_user_meta_data->>'organization_name', ''), 'Mon établissement'),
         nullif(u.raw_user_meta_data->>'full_name', '')
  into organization_name, full_name
  from auth.users u
  where u.id = current_user_id;

  insert into public.organizations (name, owner_id)
  values (organization_name, current_user_id)
  returning id into organization_id;

  insert into public.profiles (id, organization_id, full_name, role)
  values (current_user_id, organization_id, full_name, 'admin')
  on conflict (id) do update
    set organization_id = excluded.organization_id,
        full_name = coalesce(profiles.full_name, excluded.full_name);

  return organization_id;
end;
$$;

revoke all on function public.ensure_current_profile() from public;
grant execute on function public.ensure_current_profile() to authenticated;

revoke all on function public.user_organization_id() from public;
grant execute on function public.user_organization_id() to authenticated;

-- Permissions REST explicites pour les utilisateurs authentifiés.
grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.categories,
  public.suppliers,
  public.items,
  public.stock_movements,
  public.orders,
  public.order_lines,
  public.organizations,
  public.profiles
  to authenticated;

create or replace function public.user_organization_id()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (select p.organization_id
     from public.profiles p
     where p.id = auth.uid()),
    (select o.id
     from public.organizations o
     where o.owner_id = auth.uid()
     order by o.created_at asc
     limit 1)
  );
$$;

revoke all on function public.user_organization_id() from public;
grant execute on function public.user_organization_id() to authenticated;

-- Drop known policies before recreating them so this file can be executed again.
do $$
declare
  policy_record record;
begin
  for policy_record in
    select tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and (
        policyname like 'StockFlow %'
        or policyname like 'Organization %'
        or policyname like 'Users can %'
      )
  loop
    execute format('drop policy %I on public.%I', policy_record.policyname, policy_record.tablename);
  end loop;
end;
$$;

create policy "StockFlow organization select" on public.organizations
  for select using (id = public.user_organization_id() or owner_id = auth.uid());
create policy "StockFlow organization update" on public.organizations
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "StockFlow own profile select" on public.profiles
  for select using (id = auth.uid());
create policy "StockFlow own profile update" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

create policy "StockFlow organization profile select" on public.profiles
  for select using (
    id = auth.uid()
    or organization_id = public.user_organization_id()
  );

create policy "StockFlow categories" on public.categories
  for all using (organization_id = public.user_organization_id())
  with check (organization_id = public.user_organization_id());
create policy "StockFlow suppliers" on public.suppliers
  for all using (organization_id = public.user_organization_id())
  with check (organization_id = public.user_organization_id());
create policy "StockFlow items" on public.items
  for all using (organization_id = public.user_organization_id())
  with check (organization_id = public.user_organization_id());
create policy "StockFlow stock movements" on public.stock_movements
  for all using (organization_id = public.user_organization_id())
  with check (organization_id = public.user_organization_id());
create policy "StockFlow orders" on public.orders
  for all using (organization_id = public.user_organization_id())
  with check (organization_id = public.user_organization_id());

create policy "StockFlow order lines" on public.order_lines
  for all
  using (
    exists (
      select 1
      from public.orders
      where orders.id = order_lines.order_id
        and orders.organization_id = public.user_organization_id()
    )
  )
  with check (
    exists (
      select 1
      from public.orders
      where orders.id = order_lines.order_id
        and orders.organization_id = public.user_organization_id()
    )
  );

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
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_movement_type not in ('in', 'out') then
    raise exception 'Invalid movement type';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Movement quantity must be greater than zero';
  end if;

  v_org_id := public.user_organization_id();

  select quantity into v_quantity
  from public.items
  where id = p_item_id
    and organization_id = v_org_id
  for update;

  if not found then
    raise exception 'Item not found';
  end if;

  if p_movement_type = 'in' then
    v_new_quantity := v_quantity + p_quantity;
  else
    v_new_quantity := v_quantity - p_quantity;
    if v_new_quantity < 0 then
      raise exception 'Insufficient stock';
    end if;
  end if;

  update public.items
  set quantity = v_new_quantity
  where id = p_item_id
    and organization_id = v_org_id;

  insert into public.stock_movements (
    item_id,
    organization_id,
    movement_type,
    quantity,
    note
  ) values (
    p_item_id,
    v_org_id,
    p_movement_type,
    p_quantity,
    nullif(trim(p_note), '')
  );

  return v_new_quantity;
end;
$$;

revoke all on function public.record_stock_movement(uuid, text, numeric, text) from public;
grant execute on function public.record_stock_movement(uuid, text, numeric, text) to authenticated;

alter table public.orders add column if not exists organization_id uuid references public.organizations(id) on delete cascade;
alter table public.orders add column if not exists approved_at timestamptz;
update public.orders o
set organization_id = s.organization_id
from public.suppliers s
where o.supplier_id = s.id
  and o.organization_id is null
  and s.organization_id is not null;
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check
  check (status in ('draft', 'approved', 'sent', 'received', 'cancelled'));

alter table public.categories drop constraint if exists categories_name_key;
create unique index if not exists categories_org_name_unique
  on public.categories (organization_id, name);
create unique index if not exists suppliers_org_name_unique
  on public.suppliers (organization_id, name);

create or replace function public.create_order(
  p_supplier_id uuid,
  p_lines jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid := public.user_organization_id();
  v_order_id uuid;
  v_line jsonb;
  v_item_id uuid;
  v_quantity numeric;
begin
  if auth.uid() is null or v_org_id is null then
    raise exception 'Authentication and organization are required';
  end if;

  if not exists (
    select 1
    from public.suppliers
    where id = p_supplier_id
      and organization_id = v_org_id
  ) then
    raise exception 'Supplier not found';
  end if;

  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'An order must contain at least one item';
  end if;

  insert into public.orders (supplier_id, organization_id, status)
  values (p_supplier_id, v_org_id, 'draft')
  returning id into v_order_id;

  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    if jsonb_typeof(v_line) <> 'object' then
      raise exception 'Invalid order line';
    end if;

    v_item_id := (v_line->>'item_id')::uuid;
    v_quantity := (v_line->>'quantity')::numeric;

    if v_quantity is null or v_quantity <= 0 then
      raise exception 'Order quantities must be greater than zero';
    end if;

    if not exists (
      select 1
      from public.items
      where id = v_item_id
        and organization_id = v_org_id
        and (supplier_id = p_supplier_id or supplier_id is null)
    ) then
      raise exception 'An item does not belong to this supplier';
    end if;

    insert into public.order_lines (order_id, item_id, quantity)
    values (v_order_id, v_item_id, v_quantity);
  end loop;

  return v_order_id;
end;
$$;

revoke all on function public.create_order(uuid, jsonb) from public;
grant execute on function public.create_order(uuid, jsonb) to authenticated;

create or replace function public.update_order_status(
  p_order_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid := public.user_organization_id();
  v_current_status text;
  v_line record;
  v_line_count integer;
  v_valid_line_count integer;
begin
  if auth.uid() is null or v_org_id is null then
    raise exception 'Authentication and organization are required';
  end if;

  select status into v_current_status
  from public.orders
  where id = p_order_id
    and organization_id = v_org_id
  for update;

  if not found then
    raise exception 'Order not found';
  end if;

  if not (
    (v_current_status = 'draft' and p_status in ('approved', 'cancelled'))
    or (v_current_status = 'approved' and p_status in ('sent', 'cancelled'))
    or (v_current_status = 'sent' and p_status in ('received', 'cancelled'))
  ) then
    raise exception 'Invalid order status transition';
  end if;

  if p_status = 'received' then
    select count(*) into v_line_count
    from public.order_lines
    where order_id = p_order_id;

    select count(*) into v_valid_line_count
    from public.order_lines ol
    join public.items i
      on i.id = ol.item_id
      and i.organization_id = v_org_id
    where ol.order_id = p_order_id
      and ol.quantity > 0;

    if v_line_count = 0 or v_valid_line_count <> v_line_count then
      raise exception 'Order contains missing or invalid items';
    end if;

    for v_line in
      select ol.item_id, ol.quantity
      from public.order_lines ol
      join public.items i
        on i.id = ol.item_id
        and i.organization_id = v_org_id
      where ol.order_id = p_order_id
      for update of i
    loop
      update public.items
      set quantity = quantity + v_line.quantity
      where id = v_line.item_id
        and organization_id = v_org_id;

      insert into public.stock_movements (
        item_id,
        organization_id,
        movement_type,
        quantity,
        note
      ) values (
        v_line.item_id,
        v_org_id,
        'in',
        v_line.quantity,
        'Réception de la commande ' || left(p_order_id::text, 8)
      );
    end loop;
  end if;

  update public.orders
  set status = p_status,
      approved_at = case when p_status = 'approved' then now() else approved_at end,
      sent_at = case when p_status = 'sent' then now() else sent_at end,
      received_at = case when p_status = 'received' then now() else received_at end
  where id = p_order_id
    and organization_id = v_org_id;
end;
$$;

revoke all on function public.update_order_status(uuid, text) from public;
grant execute on function public.update_order_status(uuid, text) to authenticated;
