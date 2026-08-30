-- EduGestPro backend schema addition: attendance (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema.sql.

create type attendance_status as enum ('present', 'absent', 'late', 'excused');

create table class_sessions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  teacher_id uuid not null references users(id) on delete cascade,
  subject text,
  session_date date not null,
  start_time time,
  end_time time,
  created_at timestamptz not null default now()
);
create index idx_class_sessions_school_id on class_sessions(school_id);
create index idx_class_sessions_class_id on class_sessions(class_id);
create index idx_class_sessions_teacher_id on class_sessions(teacher_id);
create index idx_class_sessions_date on class_sessions(session_date);

create table attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references class_sessions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  status attendance_status not null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, student_id)
);
create index idx_attendance_records_session_id on attendance_records(session_id);
create index idx_attendance_records_student_id on attendance_records(student_id);
