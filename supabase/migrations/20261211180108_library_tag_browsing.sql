-- Read-only tag discovery; normalization remains shared JavaScript logic.
set local lock_timeout = '2s';
create or replace function public.library_tag_values()
returns table(value text)
language sql stable security invoker set search_path = ''
as $$
 select distinct t.value
 from public.bookmarks b cross join lateral pg_catalog.unnest(b.tags) t(value)
 where b.user_id=(select auth.uid()) and b.deleted_at is null and t.value is not null
 order by t.value limit 5001
$$;
revoke all on function public.library_tag_values() from public, anon;
grant execute on function public.library_tag_values() to authenticated;
create index if not exists bookmarks_active_tags on public.bookmarks using gin(tags) where deleted_at is null;
create index if not exists bookmarks_active_recent on public.bookmarks(user_id,created_at desc,id desc) where deleted_at is null;
