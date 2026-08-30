-- EduGestPro backend schema addition: internal messaging (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_student_matricule.sql.

create table conversations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  participant_one_id uuid not null references users(id) on delete cascade,
  participant_two_id uuid not null references users(id) on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  constraint conversations_distinct_participants check (participant_one_id <> participant_two_id),
  unique (school_id, participant_one_id, participant_two_id)
);
create index idx_conversations_school_id on conversations(school_id);
create index idx_conversations_participant_one on conversations(participant_one_id);
create index idx_conversations_participant_two on conversations(participant_two_id);

create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_id uuid not null references users(id) on delete cascade,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index idx_messages_conversation_id on messages(conversation_id);
create index idx_messages_sender_id on messages(sender_id);
