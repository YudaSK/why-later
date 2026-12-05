-- Why Later? — Friend Body-Double Rooms (Supabase schema)
--
-- PRIVACY: no sensitive PII is stored anywhere in this schema. Only display
-- nicknames, room codes, short task labels, and supportive messages are
-- persisted — never emails, phone numbers, or account data.
--
-- This script is idempotent: paste it into the Supabase SQL Editor and
-- re-run it any time without errors. The reserved code DEMO26 (the isolated
-- Judge Demo sandbox) can never exist as a real room.

-- gen_random_uuid() ships with pgcrypto; the guard keeps this portable.
create extension if not exists pgcrypto;

-- --- Tables -------------------------------------------------------------------

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null
    check (code ~ '^[A-Z0-9]{4,8}$' and code <> 'DEMO26'),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.sprints (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms (code) on delete cascade,
  nickname text not null,
  emotion text not null,
  task_label text not null,
  micro_step text not null,
  duration_sec integer not null
    check (duration_sec > 0 and duration_sec <= 7200),
  status text not null default 'active'
    check (status in ('active', 'completed', 'extended')),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.wins (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms (code) on delete cascade,
  nickname text not null,
  concrete_note text not null,
  minutes_saved integer not null default 15
    check (minutes_saved >= 0 and minutes_saved <= 600),
  created_at timestamptz not null default now()
);

create table if not exists public.nudges (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms (code) on delete cascade,
  from_nickname text not null,
  to_nickname text,
  message text not null,
  created_at timestamptz not null default now()
);

-- --- Indexes --------------------------------------------------------------------

create index if not exists sprints_room_code_started_at_idx
  on public.sprints (room_code, started_at desc);

create index if not exists wins_room_code_created_at_idx
  on public.wins (room_code, created_at desc);

create index if not exists nudges_room_code_created_at_idx
  on public.nudges (room_code, created_at desc);

-- --- Row Level Security --------------------------------------------------------

alter table public.rooms enable row level security;
alter table public.sprints enable row level security;
alter table public.wins enable row level security;
alter table public.nudges enable row level security;

-- Hackathon scope: anyone holding a room code (via the public anon key) may
-- read rooms and write sprints/wins/nudges into them. No user accounts.

drop policy if exists "rooms are readable by everyone" on public.rooms;
create policy "rooms are readable by everyone"
  on public.rooms
  for select
  to anon, authenticated
  using (true);

drop policy if exists "anyone can create rooms" on public.rooms;
create policy "anyone can create rooms"
  on public.rooms
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "sprints are readable by everyone" on public.sprints;
create policy "sprints are readable by everyone"
  on public.sprints
  for select
  to anon, authenticated
  using (true);

drop policy if exists "anyone can start sprints" on public.sprints;
create policy "anyone can start sprints"
  on public.sprints
  for insert
  to anon, authenticated
  with check (true);

-- UPDATE is required so sprinters can finish or extend their sprints.
drop policy if exists "anyone can finish or extend sprints" on public.sprints;
create policy "anyone can finish or extend sprints"
  on public.sprints
  for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "wins are readable by everyone" on public.wins;
create policy "wins are readable by everyone"
  on public.wins
  for select
  to anon, authenticated
  using (true);

drop policy if exists "anyone can log wins" on public.wins;
create policy "anyone can log wins"
  on public.wins
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "nudges are readable by everyone" on public.nudges;
create policy "nudges are readable by everyone"
  on public.nudges
  for select
  to anon, authenticated
  using (true);

drop policy if exists "anyone can send nudges" on public.nudges;
create policy "anyone can send nudges"
  on public.nudges
  for insert
  to anon, authenticated
  with check (true);

-- --- Realtime --------------------------------------------------------------------
-- Live sprint countdowns, win toasts, and nudge banners need Realtime. The
-- DO blocks guard against duplicate_object errors on re-runs.

do $$
begin
  alter publication supabase_realtime add table public.sprints;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.wins;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.nudges;
exception
  when duplicate_object then null;
end $$;
