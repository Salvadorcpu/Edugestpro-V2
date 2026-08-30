-- EduGestPro backend schema addition: admissions (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_grades.sql.

create type applicant_status as enum ('pending', 'admitted', 'rejected');

create table applicants (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  first_name text not null,
  last_name text not null,
  date_of_birth date,
  gender text,
  desired_class_id uuid references classes(id) on delete set null,
  guardian_name text,
  guardian_phone text,
  guardian_email text,
  status applicant_status not null default 'pending',
  notes text,
  converted_student_id uuid references students(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_applicants_school_id on applicants(school_id);
create index idx_applicants_status on applicants(status);
create index idx_applicants_desired_class_id on applicants(desired_class_id);

create table admission_tests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  title text not null,
  subject text,
  test_date date not null,
  max_score numeric(5,2) not null default 20,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_admission_tests_school_id on admission_tests(school_id);
create index idx_admission_tests_class_id on admission_tests(class_id);

create table admission_results (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references admission_tests(id) on delete cascade,
  applicant_id uuid not null references applicants(id) on delete cascade,
  score numeric(5,2) not null,
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (test_id, applicant_id),
  constraint admission_results_score_not_negative check (score >= 0)
);
create index idx_admission_results_test_id on admission_results(test_id);
create index idx_admission_results_applicant_id on admission_results(applicant_id);
