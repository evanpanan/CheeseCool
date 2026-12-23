-- Read-only, bounded to the same recent non-deleted window as the private graph.
-- One regex scan per document, not a full-text scan per pair of bookmarks.
create function public.graph_body_mentions(symbols text[])
returns jsonb language sql stable security invoker set search_path=pg_catalog as $$
 with pattern as (
   select '(^|[^a-z0-9])(' || string_agg(distinct lower(s),'|') || ')(?=$|[^a-z0-9])' as re
   from unnest(symbols[1:2000]) s where s ~ '^[A-Z][A-Z0-9]{3,15}$'
 ), docs as (
   select id,content from public.bookmarks
   where user_id=(select auth.uid()) and deleted_at is null
   order by created_at desc,id desc limit 2000
 ), hits as (
   select d.id,upper(m.parts[2]) as symbol
   from docs d cross join pattern p
   cross join lateral regexp_matches(lower(d.content),p.re,'g') as m(parts)
   group by d.id,m.parts[2] order by d.id,m.parts[2] limit 4000
 )
 select coalesce(jsonb_agg(hits),'[]'::jsonb) from hits;
$$;
revoke all on function public.graph_body_mentions(text[]) from public,anon;
grant execute on function public.graph_body_mentions(text[]) to authenticated;
