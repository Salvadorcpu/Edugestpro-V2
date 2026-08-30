-- EduGestPro backend schema addition: staff payroll / bulletins de paie (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_bulletin_officiel.sql.
--
-- Salary structure is kept simple (a free base salary per staff member, no
-- grille indiciaire) and retenues (IRPP/CNSS) are stored as editable line
-- items: the app suggests amounts via a bracket-based estimate, but the
-- admin/comptable can always correct any figure before it is recorded.

create table staff_salary_profiles (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  staff_id uuid not null references users(id) on delete cascade,
  base_salary numeric(12,2) not null default 0,
  transport_allowance numeric(12,2) not null default 0,
  seniority_allowance numeric(12,2) not null default 0,
  family_parts numeric(4,2) not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (staff_id)
);
create index idx_staff_salary_profiles_school_id on staff_salary_profiles(school_id);

create table payslips (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  staff_id uuid not null references users(id) on delete cascade,
  period text not null, -- 'YYYY-MM'
  gains jsonb not null default '[]', -- [{label, amount, taxable}]
  retenues jsonb not null default '[]', -- [{label, amount}] (IRPP, CNSS...)
  other_deductions jsonb not null default '[]', -- [{label, amount}] (acomptes, prêts, avances)
  total_brut numeric(12,2) not null default 0,
  total_retenues numeric(12,2) not null default 0,
  total_other_deductions numeric(12,2) not null default 0,
  net_a_payer numeric(12,2) not null default 0,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (staff_id, period)
);
create index idx_payslips_school_id on payslips(school_id);
create index idx_payslips_staff_id on payslips(staff_id);
