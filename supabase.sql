create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  idea text not null,
  result jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.analyses enable row level security;
create policy "own rows select" on public.analyses for select using (user_id = auth.uid());
create policy "own rows insert" on public.analyses for insert with check (user_id = auth.uid());
create policy "own rows delete" on public.analyses for delete using (user_id = auth.uid());
