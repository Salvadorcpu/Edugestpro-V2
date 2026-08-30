-- EduGestPro backend schema addition: advanced branding (favicon, tab title, font) (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_student_documents.sql.

alter table schools add column favicon_url text;
alter table schools add column browser_title text;
alter table schools add column font_family text;
