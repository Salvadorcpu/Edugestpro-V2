-- EduGestPro backend schema addition: school branding (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_finance.sql.

alter table schools add column slug text unique;
alter table schools add column logo_url text;
alter table schools add column primary_color text default '#4f46e5';
alter table schools add column secondary_color text default '#7c3aed';
alter table schools add column login_image_url text;
alter table schools add column welcome_message text;

create index idx_schools_slug on schools(slug);
