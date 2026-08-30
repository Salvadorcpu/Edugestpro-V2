-- EduGestPro backend schema addition: richer public admission form (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_payroll_simplify.sql.
--
-- Adds the fields needed for the 3-step public registration form: previous
-- school/class for the student, and a properly split guardian identity
-- (first/last name, address, relationship) instead of one free-text name.
-- guardian_name is kept (existing rows + a few UI spots still read it) and
-- is now populated as "first_name last_name" on write.

alter table applicants add column previous_school text;
alter table applicants add column previous_class text;
alter table applicants add column guardian_first_name text;
alter table applicants add column guardian_last_name text;
alter table applicants add column guardian_address text;
alter table applicants add column guardian_relationship text;
