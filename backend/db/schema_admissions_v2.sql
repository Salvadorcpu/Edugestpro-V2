-- EduGestPro backend schema addition: online admissions (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_announcements.sql.

alter table applicants add column rejection_reason text;

create table applicant_documents (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references applicants(id) on delete cascade,
  label text,
  file_url text not null,
  created_at timestamptz not null default now()
);
create index idx_applicant_documents_applicant_id on applicant_documents(applicant_id);
