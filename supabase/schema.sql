-- Run this once in Supabase: SQL Editor > New query > paste > Run
create table public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  idea text not null,
  verdict text,
  result jsonb not null,
  created_at timestamptz not null default now()
);
create index on public.analyses (user_id, created_at desc);
alter table public.analyses enable row level security;
-- Each user can only see, add and delete their own rows.
create policy "own select" on public.analyses for select using (auth.uid() = user_id);
create policy "own insert" on public.analyses for insert with check (auth.uid() = user_id);
create policy "own delete" on public.analyses for delete using (auth.uid() = user_id);
