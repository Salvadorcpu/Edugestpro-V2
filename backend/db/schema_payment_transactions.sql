-- EduGestPro backend schema addition: online payment transactions (Supabase / Postgres)
-- Run this in the Supabase SQL editor after db/schema_finance_v2.sql.
--
-- Tracks in-progress/completed attempts to pay an invoice through an online
-- provider (Orange Money today, others later). On success, a row is also
-- inserted into `payments` so admin reporting stays a single source of truth.

create type payment_transaction_status as enum ('pending', 'success', 'failed', 'cancelled');

create table payment_transactions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  invoice_id uuid not null references student_invoices(id) on delete cascade,
  initiated_by uuid references users(id) on delete set null,
  provider text not null default 'orange_money',
  amount numeric(12,2) not null,
  status payment_transaction_status not null default 'pending',
  provider_reference text,
  provider_payload jsonb,
  payment_id uuid references payments(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_transactions_amount_positive check (amount > 0)
);
create index idx_payment_transactions_school_id on payment_transactions(school_id);
create index idx_payment_transactions_invoice_id on payment_transactions(invoice_id);
create unique index idx_payment_transactions_provider_reference on payment_transactions(provider, provider_reference) where provider_reference is not null;
