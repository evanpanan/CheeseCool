-- Server-owned task mapping; bearer credentials and provider task IDs never reach clients.
create table public.video_transcriptions(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 bookmark_id uuid not null references public.bookmarks(id) on delete cascade,
 source_hash text not null, task_id text, task_result jsonb,
 created_at timestamptz not null default now(), finished_at timestamptz,
 unique(user_id,bookmark_id,source_hash)
);
create index video_transcriptions_bookmark on public.video_transcriptions(bookmark_id);
alter table public.video_transcriptions enable row level security;
revoke all on public.video_transcriptions from public,anon,authenticated;
grant all on public.video_transcriptions to service_role;
create policy transcription_server on public.video_transcriptions for all to service_role using(true) with check(true);
create index video_transcriptions_pending on public.video_transcriptions(created_at) where finished_at is null and task_id is not null;
