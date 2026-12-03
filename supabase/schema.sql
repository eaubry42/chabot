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
  status text not null default 'draft' check (status in ('draft', 'sent', 'received', 'cancelled')),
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

alter table categories enable row level security;
alter table suppliers enable row level security;
alter table items enable row level security;
alter table stock_movements enable row level security;
alter table orders enable row level security;
alter table order_lines enable row level security;
