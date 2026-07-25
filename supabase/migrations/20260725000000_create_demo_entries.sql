create table public.demo_entries (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  detail text not null check (char_length(detail) between 1 and 240),
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.demo_entries enable row level security;

-- Keep SQL privileges as narrow as the disposable RLS policies below.
revoke all on table public.demo_entries from anon, authenticated;
grant select on table public.demo_entries to anon, authenticated;
grant insert (title, detail) on table public.demo_entries to anon, authenticated;

-- Disposable demo policy: replace before storing real or sensitive data.
create policy "demo entries are readable"
on public.demo_entries
for select
to anon, authenticated
using (true);

-- Disposable demo policy: replace before storing real or sensitive data.
create policy "demo entries can be added"
on public.demo_entries
for insert
to anon, authenticated
with check (true);
