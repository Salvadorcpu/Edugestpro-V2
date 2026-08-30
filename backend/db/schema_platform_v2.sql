-- EduGestPro backend schema addition: school status + login tracking (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_platform_admin.sql.

alter table schools add column is_active boolean not null default true;
alter table users add column last_login_at timestamptz;
