-- EduGestPro backend schema addition: finance (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_admissions.sql.

create table fee_schedules (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  class_id uuid references classes(id) on delete set null,
  academic_year text not null,
  label text not null,
  amount numeric(12,2) not null,
  due_date date,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint fee_schedules_amount_positive check (amount > 0)
);
create index idx_fee_schedules_school_id on fee_schedules(school_id);
create index idx_fee_schedules_class_id on fee_schedules(class_id);

create table student_invoices (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  fee_schedule_id uuid references fee_schedules(id) on delete set null,
  label text not null,
  amount_due numeric(12,2) not null,
  due_date date,
  academic_year text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_invoices_amount_due_positive check (amount_due >= 0)
);
create index idx_student_invoices_school_id on student_invoices(school_id);
create index idx_student_invoices_student_id on student_invoices(student_id);
create index idx_student_invoices_fee_schedule_id on student_invoices(fee_schedule_id);

create type payment_method as enum ('cash', 'mobile_money', 'bank_transfer', 'other');

create table payments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  invoice_id uuid not null references student_invoices(id) on delete cascade,
  amount numeric(12,2) not null,
  method payment_method not null default 'cash',
  paid_at date not null default current_date,
  received_by uuid references users(id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  constraint payments_amount_positive check (amount > 0)
);
create index idx_payments_school_id on payments(school_id);
create index idx_payments_invoice_id on payments(invoice_id);
