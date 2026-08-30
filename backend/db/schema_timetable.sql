-- EduGestPro backend schema addition: timetable (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_admissions_v2.sql.

create table timetable_slots (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  teacher_id uuid references users(id) on delete set null,
  subject text,
  day_of_week smallint not null,
  start_time time not null,
  end_time time not null,
  room text,
  created_at timestamptz not null default now(),
  constraint timetable_slots_day_check check (day_of_week between 1 and 6),
  constraint timetable_slots_time_check check (end_time > start_time)
);
create index idx_timetable_slots_school_id on timetable_slots(school_id);
create index idx_timetable_slots_class_id on timetable_slots(class_id);
create index idx_timetable_slots_teacher_id on timetable_slots(teacher_id);
