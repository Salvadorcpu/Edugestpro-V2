-- EduGestPro backend schema change: simplify staff salary profile (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_payroll.sql.
--
-- Indemnité de logement and allocations familiales are dropped from the
-- fixed profile fields: housing is mostly relevant to boarding/rural
-- schools and family allowances are normally paid via CNSS rather than the
-- employer, so both are niche enough to add as a custom line item on a
-- payslip instead of a dedicated field on every staff profile.

alter table staff_salary_profiles drop column housing_allowance;
alter table staff_salary_profiles drop column family_allowance;
