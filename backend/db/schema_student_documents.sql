-- EduGestPro backend schema addition: student document dossiers (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_finance_v2.sql.

create table student_documents (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  school_id uuid not null references schools(id) on delete cascade,
  label text,
  file_url text not null,
  uploaded_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_student_documents_student_id on student_documents(student_id);
