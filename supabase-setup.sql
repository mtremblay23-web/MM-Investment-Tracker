-- Run this in Supabase → SQL Editor → New query → paste → Run

-- 1. Create the table that stores each user's app state
create table if not exists public.app_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state   jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Enable Row Level Security so users can only access their own row
alter table public.app_state enable row level security;

-- 3. Policy: users can read their own data
create policy "Users can read own state"
  on public.app_state for select
  using (auth.uid() = user_id);

-- 4. Policy: users can insert their own data
create policy "Users can insert own state"
  on public.app_state for insert
  with check (auth.uid() = user_id);

-- 5. Policy: users can update their own data
create policy "Users can update own state"
  on public.app_state for update
  using (auth.uid() = user_id);
