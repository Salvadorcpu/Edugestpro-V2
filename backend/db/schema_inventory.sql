-- EduGestPro backend schema addition: inventory / logistics (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_audit.sql.

create table inventory_items (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  name text not null,
  category text,
  unit text,
  quantity numeric not null default 0,
  min_threshold numeric not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, name)
);
create index idx_inventory_items_school_id on inventory_items(school_id);

create table inventory_movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references inventory_items(id) on delete cascade,
  type text not null check (type in ('in', 'out')),
  quantity numeric not null check (quantity > 0),
  reason text,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_inventory_movements_item_id on inventory_movements(item_id);
