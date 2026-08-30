-- EduGestPro backend schema addition: platform administrators (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_branding.sql.
-- Platform admins (the EduGestPro team) are users with role 'super_admin' and no school_id.

alter table users alter column school_id drop not null;
alter type user_role add value 'super_admin';
