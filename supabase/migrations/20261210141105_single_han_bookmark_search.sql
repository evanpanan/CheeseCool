-- Preserve a single Han character as a lexical query. Keep ownership, ranking,
-- embedding-space checks and the 60-result cap unchanged; do not rewrite data.
create or replace function public.search_bookmarks_v2(query_text text,query_embedding extensions.vector default null,query_space text default 'openai:text-embedding-3-small:1536')
returns table(id uuid) language sql stable security invoker set search_path=public,extensions as $$
 with terms as (select array_agg(distinct t) words from regexp_split_to_table(lower(left(query_text,240)),'[[:space:][:punct:]]+') t where length(t)>1 or t ~ '^[㐀-䶿一-鿿]$'),
 eligible as (
  select b.id,b.created_at,(1-(case when b.embedding_space=query_space then b.embedding end <=> query_embedding))::double precision similarity,
   (select coalesce(sum(case when strpos(lower(b.title),word)>0 then 4.0 else 0 end + case when strpos(lower(array_to_string(b.tags,' ')),word)>0 then 3.0 else 0 end + case when strpos(lower(coalesce(b.ai_summary,b.summary,'')),word)>0 then 1.0 else 0 end + case when strpos(lower(coalesce(b.content,'')),word)>0 then .25 else 0 end + case when strpos(lower(coalesce(b.notes,'')),word)>0 then 1.5 else 0 end + case when strpos(lower(b.canonical_url),word)>0 then .5 else 0 end),0) from unnest(t.words) word)::double precision hits
  from public.bookmarks b cross join terms t where b.user_id=(select auth.uid()) and b.deleted_at is null
 ), lexical as (select id,row_number() over(order by hits desc,created_at desc,id) r from eligible where hits>0 order by hits desc,created_at desc,id limit 120),
 semantic as (select id,row_number() over(order by similarity desc,id) r from eligible where similarity>=.5 order by similarity desc,id limit 120)
 select e.id from eligible e left join lexical l using(id) left join semantic s using(id) where l.r is not null or s.r is not null
 order by (coalesce(1.0/(60+l.r),0)+coalesce(1.0/(60+s.r),0)) desc,e.hits desc,e.created_at desc,e.id limit 60;
$$;


revoke all on function public.search_bookmarks_v2(text,extensions.vector,text) from public,anon;
grant execute on function public.search_bookmarks_v2(text,extensions.vector,text) to authenticated;
