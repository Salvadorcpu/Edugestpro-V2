-- EduGestPro backend schema addition: grades (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_attendance.sql.

create type school_term as enum ('1', '2', '3');

create table evaluations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  teacher_id uuid not null references users(id) on delete cascade,
  subject text not null,
  title text not null,
  term school_term not null,
  eval_date date not null,
  max_score numeric(5,2) not null default 20,
  coefficient numeric(5,2) not null default 1,
  created_at timestamptz not null default now()
);
create index idx_evaluations_school_id on evaluations(school_id);
create index idx_evaluations_class_id on evaluations(class_id);
create index idx_evaluations_teacher_id on evaluations(teacher_id);
create index idx_evaluations_term on evaluations(term);

create table grades (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references evaluations(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  score numeric(5,2) not null,
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (evaluation_id, student_id),
  constraint grades_score_not_negative check (score >= 0)
);
create index idx_grades_evaluation_id on grades(evaluation_id);
create index idx_grades_student_id on grades(student_id);
