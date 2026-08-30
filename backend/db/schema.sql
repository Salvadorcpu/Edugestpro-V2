-- EduGestPro backend schema (Supabase / Postgres)
-- Run this in the Supabase SQL editor for the project referenced by SUPABASE_URL.

create extension if not exists "pgcrypto";

create type user_role as enum ('admin', 'teacher', 'parent');

create table schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  phone text,
  email text,
  created_at timestamptz not null default now()
);

create table users (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  password_hash text not null,
  role user_role not null,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_users_school_id on users(school_id);
create index idx_users_role on users(role);

create table classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  name text not null,
  level text,
  academic_year text not null,
  created_at timestamptz not null default now(),
  unique (school_id, name, academic_year)
);
create index idx_classes_school_id on classes(school_id);

create table students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  class_id uuid references classes(id) on delete set null,
  first_name text not null,
  last_name text not null,
  date_of_birth date,
  gender text,
  enrollment_date date not null default current_date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_students_school_id on students(school_id);
create index idx_students_class_id on students(class_id);

create table teacher_classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references users(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  subject text,
  created_at timestamptz not null default now(),
  unique (teacher_id, class_id, subject)
);
create index idx_teacher_classes_teacher on teacher_classes(teacher_id);
create index idx_teacher_classes_class on teacher_classes(class_id);

create table parent_students (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references users(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  relationship text,
  created_at timestamptz not null default now(),
  unique (parent_id, student_id)
);
create index idx_parent_students_parent on parent_students(parent_id);
create index idx_parent_students_student on parent_students(student_id);
