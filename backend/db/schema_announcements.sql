-- EduGestPro backend schema addition: announcements (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_platform_owner.sql.

create type announcement_audience as enum ('all', 'teacher', 'parent');

create table announcements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  title text not null,
  content text not null,
  audience announcement_audience not null default 'all',
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_announcements_school_id on announcements(school_id);
create index idx_announcements_audience on announcements(audience);
