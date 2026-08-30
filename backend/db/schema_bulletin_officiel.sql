-- EduGestPro backend schema addition: official-format bulletin support (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_password_resets.sql.
--
-- Matches the real "Bulletin de notes" format used in Centrafrique:
-- coefficient lives on the subject-in-class assignment (not per evaluation),
-- and each evaluation is tagged devoir/composition so the bulletin can show
-- separate Dev. / Comp. / Moy. / Coef / Total columns per subject.

alter table teacher_classes add column coefficient numeric(5,2) not null default 1;

alter table evaluations add column type text not null default 'devoir';
alter table evaluations add constraint evaluations_type_check check (type in ('devoir', 'composition'));
