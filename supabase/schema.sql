-- Run in Supabase SQL Editor. Create a dedicated Auth user manually.
-- Disable public signups. Replace the email below with the dedicated account.
create table if not exists public.community_entries (
 id uuid primary key default gen_random_uuid(),
 project text not null check (project in ('winter26')),
 area text not null check (area in ('Bauprojekte','Ideen','Checklisten','Archiv','Marktplatz','Orte','Winteralbum','Wiki','Spielerprofile','Ranglisten')),
 title text not null check (char_length(trim(title)) between 1 and 120),
 body text not null check (char_length(trim(body)) between 1 and 4000),
 created_at timestamptz not null default now()
);
alter table public.community_entries enable row level security;
revoke all on public.community_entries from anon, authenticated;
grant select, insert on public.community_entries to authenticated;
drop policy if exists community_read on public.community_entries;
drop policy if exists community_insert on public.community_entries;
create policy community_read on public.community_entries for select to authenticated
using ((select auth.jwt()->>'email') = 'community@example.invalid');
create policy community_insert on public.community_entries for insert to authenticated
with check ((select auth.jwt()->>'email') = 'community@example.invalid');
create index if not exists community_entries_project_area on public.community_entries(project,area,created_at desc);