-- EduGestPro backend schema addition: track which parent physically paid (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_inventory.sql.

alter table payments add column paid_by_parent_id uuid references users(id) on delete set null;
alter table payments add column paid_by_parent_name text;
