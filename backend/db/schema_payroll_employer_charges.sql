-- EduGestPro backend schema change: track employer-side payroll charges (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_payroll_simplify.sql.
--
-- "Charge patronale" (CNSS employeur, ACFPE...) is money the school pays on
-- top of the salary — it never reduces the employee's net_a_payer, it's
-- tracked purely so the school can see its real total cost per employee.

alter table payslips add column employer_charges jsonb not null default '[]'; -- [{label, amount}] (CNSS employeur, ACFPE...)
alter table payslips add column total_employer_charges numeric(12,2) not null default 0;
