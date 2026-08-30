-- EduGestPro backend schema addition: end-of-year class promotion (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_admissions_v3.sql.
--
-- Records the admin's end-of-year decision for each student (promoted to the
-- next class, repeats the current level, or leaves the school) and keeps a
-- history row per student per academic year — students only ever carry one
-- current class_id, so without this table a student's prior classes/years
-- would be lost the moment they're promoted.

create type promotion_decision as enum ('promoted', 'repeated', 'withdrawn');

create table student_promotions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  from_class_id uuid references classes(id) on delete set null,
  from_academic_year text not null,
  to_class_id uuid references classes(id) on delete set null,
  decision promotion_decision not null,
  annual_average numeric(5,2),
  notes text,
  decided_by uuid references users(id) on delete set null,
  decided_at timestamptz not null default now(),
  unique (student_id, from_academic_year)
);
create index idx_student_promotions_school_id on student_promotions(school_id);
create index idx_student_promotions_student_id on student_promotions(student_id);
create index idx_student_promotions_from_class_id on student_promotions(from_class_id);
