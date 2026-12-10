-- Avoid Latin substring accidents (ui in building/require, ai in chair).
-- This immutable helper reads no tables and never bypasses caller permissions.
create or replace function public.bookmark_term_matches(source_text text,term text)
returns boolean language sql immutable parallel safe security invoker set search_path=pg_catalog as $$
 select coalesce(term,'')<>'' and case when lower(term) ~ '^[a-z0-9]+$'
  then coalesce(lower(source_text),'') ~ ('(^|[^a-z0-9])'||lower(term)||'([^a-z0-9]|$)')
  else strpos(coalesce(lower(source_text),''),lower(term))>0 end;
$$;
revoke all on function public.bookmark_term_matches(text,text) from public,anon;
grant execute on function public.bookmark_term_matches(text,text) to authenticated,service_role;

-- Preserve the existing hybrid rank fusion, model-space guard, ownership and cap.
create or replace function public.search_bookmarks_v2(query_text text,query_embedding extensions.vector default null,query_space text default 'openai:text-embedding-3-small:1536')
returns table(id uuid) language sql stable security invoker set search_path=public,extensions as $$
 with terms as (select array_agg(distinct t) words from regexp_split_to_table(lower(left(query_text,240)),'[[:space:][:punct:]]+') t where length(t)>1 or t ~ '^[㐀-䶿一-鿿]$'),
 eligible as (
  select b.id,b.created_at,(1-(case when b.embedding_space=query_space then b.embedding end <=> query_embedding))::double precision similarity,
   (select coalesce(sum(case when public.bookmark_term_matches(b.title,word) then 4.0 else 0 end + case when public.bookmark_term_matches(array_to_string(b.tags,' '),word) then 3.0 else 0 end + case when public.bookmark_term_matches(coalesce(b.ai_summary,b.summary,''),word) then 1.0 else 0 end + case when public.bookmark_term_matches(coalesce(b.content,''),word) then .25 else 0 end + case when public.bookmark_term_matches(coalesce(b.notes,''),word) then 1.5 else 0 end + case when public.bookmark_term_matches(b.canonical_url,word) then .5 else 0 end),0) from unnest(t.words) word)::double precision hits
  from public.bookmarks b cross join terms t where b.user_id=(select auth.uid()) and b.deleted_at is null
 ), lexical as (select id,row_number() over(order by hits desc,created_at desc,id) r from eligible where hits>0 order by hits desc,created_at desc,id limit 120),
 semantic as (select id,row_number() over(order by similarity desc,id) r from eligible where similarity>=.5 order by similarity desc,id limit 120)
 select e.id from eligible e left join lexical l using(id) left join semantic s using(id) where l.r is not null or s.r is not null
 order by (coalesce(1.0/(60+l.r),0)+coalesce(1.0/(60+s.r),0)) desc,e.hits desc,e.created_at desc,e.id limit 60;
$$;


revoke all on function public.search_bookmarks_v2(text,extensions.vector,text) from public,anon;
grant execute on function public.search_bookmarks_v2(text,extensions.vector,text) to authenticated;
