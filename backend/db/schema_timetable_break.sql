-- EduGestPro backend schema addition: timetable break slots (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_timetable.sql.

alter table timetable_slots add column is_break boolean not null default false;
