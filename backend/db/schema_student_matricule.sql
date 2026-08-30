-- EduGestPro backend schema addition: student registration number (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_payment_transactions.sql.

alter table students add column matricule text;
create unique index idx_students_matricule on students(school_id, matricule) where matricule is not null;
