-- Explicit personal context only. Never part of bookmark exports, MCP or shared graphs.
create table public.personal_memories (
  user_id uuid not null references auth.users(id) on delete cascade,
  slot smallint not null check(slot between 1 and 80),
  id uuid not null default gen_random_uuid(),
  content text not null check(char_length(btrim(content)) between 1 and 500),
  kind text not null check(kind in ('preference','decision','thought')),
  updated_at timestamptz not null default now(),
  primary key(user_id,slot),
  unique(user_id,id)
);
alter table public.personal_memories enable row level security;
revoke all on table public.personal_memories from public,anon,authenticated;
grant select,insert,update,delete on table public.personal_memories to authenticated;
create policy personal_memories_owner on public.personal_memories for all to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
