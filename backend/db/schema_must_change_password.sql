-- EduGestPro backend schema addition: forced password change on first login (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_branding_v2.sql.

alter table users add column must_change_password boolean not null default false;
