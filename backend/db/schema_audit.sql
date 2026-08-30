-- EduGestPro backend schema addition: audit log (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_timetable.sql.

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references schools(id) on delete cascade,
  user_id uuid references users(id) on delete set null,
  user_name text,
  role text,
  action text not null,
  resource text,
  method text not null,
  path text not null,
  status_code integer not null,
  ip text,
  created_at timestamptz not null default now()
);
create index idx_audit_logs_school_id on audit_logs(school_id);
create index idx_audit_logs_created_at on audit_logs(created_at desc);
