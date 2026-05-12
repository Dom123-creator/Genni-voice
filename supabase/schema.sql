-- Genni Voice Campaign — schema.
-- Paste this into Supabase → SQL Editor → Run.
-- After running, run `npm run seed` from the project root to load the 100-salon list.

create table if not exists salons (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  phone         text,                            -- E.164, NULL when phone unknown ("TBD")
  city          text,
  state         text,                            -- 2-letter US state code
  tier          int,                             -- 1 = priority, 2 = secondary
  status        text not null default 'ready',
  notes         text default '',
  vapi_call_id  text,
  rep           text,                            -- last rep to touch this salon
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

create table if not exists calls (
  id              text primary key,             -- Vapi call id
  salon_id        uuid references salons(id) on delete set null,
  salon_name      text,
  phone           text,
  status          text,                          -- queued | ringing | in-progress | ended | failed
  ended_reason    text,                          -- voicemail | customer-ended-call | no-answer | ...
  started_at      timestamptz,
  ended_at        timestamptz,
  duration        int,                           -- seconds
  transcript      jsonb,                         -- string OR array of {role, message}
  summary         text,
  recording_url   text,
  raw             jsonb,                         -- last webhook payload for debugging
  rep             text,                          -- rep who launched the call
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

create index if not exists calls_started_at_idx on calls (started_at desc);
create index if not exists calls_salon_id_idx   on calls (salon_id);

-- If you already ran an earlier version of this schema, run these once instead:
--   alter table salons alter column phone drop not null;
--   alter table salons add column if not exists state text;
--   alter table salons add column if not exists tier int;
--   alter table salons add column if not exists rep text;
--   alter table calls  add column if not exists rep text;

-- ── RLS ──────────────────────────────────────────────────────────────────────
-- This pass has no auth: the sales team accesses the app with the anon key,
-- so we allow anon to read/write both tables. The webhook + /api/launch-call
-- use the service role key and bypass RLS regardless.
-- TIGHTEN THIS BEFORE EXPOSING THE APP PUBLICLY.
alter table salons enable row level security;
alter table calls  enable row level security;

drop policy if exists "anon all on salons" on salons;
drop policy if exists "anon all on calls"  on calls;

create policy "anon all on salons" on salons for all using (true) with check (true);
create policy "anon all on calls"  on calls  for all using (true) with check (true);
