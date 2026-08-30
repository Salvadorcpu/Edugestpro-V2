-- EduGestPro backend schema addition: platform owner distinction (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_platform_v2.sql.
-- Only the owner can add/deactivate other platform team members.

alter table users add column is_owner boolean not null default false;
