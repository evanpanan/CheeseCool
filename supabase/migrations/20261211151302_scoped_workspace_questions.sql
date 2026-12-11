create or replace function public.scoped_knowledge_candidates(query_text text,query_embedding extensions.vector default null,query_space text default 'openai:text-embedding-3-small:1536',scope_ids uuid[] default null)
returns table(chunk_id uuid,bookmark_id uuid,title text,url text,content text,score double precision,source_hash text,lexical_rank bigint,semantic_rank bigint)
language sql stable security invoker set search_path=public,extensions as $$
 with terms as (
  select array_agg(distinct t) words from regexp_split_to_table(lower(left(query_text,240)),'[[:space:][:punct:]]+') t where length(t)>1 or t ~ '^[㐀-䶿一-鿿]$'
 ), eligible as (
  select c.id chunk_id,b.id bookmark_id,b.title,coalesce(b.final_url,b.original_url) url,c.content,b.source_hash,
   (select coalesce(sum(case when public.bookmark_term_matches(c.content,word) then 1.0 else 0 end + case when public.bookmark_term_matches(b.title,word) then 2.0 else 0 end + case when public.bookmark_term_matches(array_to_string(b.tags,' '),word) then 1.5 else 0 end),0) from unnest(t.words) word)::double precision hits,
   (1-(case when c.embedding_space=query_space and c.embedding is not null then c.embedding when b.embedding_space=query_space then b.embedding end <=> query_embedding))::double precision similarity
  from public.bookmark_chunks c join public.bookmarks b on b.id=c.bookmark_id cross join terms t
  where c.user_id=(select auth.uid()) and b.user_id=(select auth.uid()) and b.deleted_at is null and c.source_hash=b.source_hash and b.id=any(scope_ids) and cardinality(scope_ids) between 1 and 2000
 ), lexical_diverse as (
  select *,row_number() over(partition by bookmark_id order by hits desc,chunk_id) doc_rank from eligible where hits>0
 ), lexical as (
  select chunk_id,row_number() over(order by hits desc,chunk_id) r from lexical_diverse where doc_rank<=3 order by hits desc,chunk_id limit 120
 ), semantic_diverse as (
  select *,row_number() over(partition by bookmark_id order by similarity desc,chunk_id) doc_rank from eligible where similarity>=.5
 ), semantic as (
  select chunk_id,row_number() over(order by similarity desc,chunk_id) r from semantic_diverse where doc_rank<=3 order by similarity desc,chunk_id limit 120
 ), fused as (
  select e.*,l.r lr,s.r sr,(coalesce(1.0/(60+l.r),0)+coalesce(1.0/(60+s.r),0))::double precision fused_score
  from eligible e left join lexical l using(chunk_id) left join semantic s using(chunk_id) where l.r is not null or s.r is not null or (not exists(select 1 from lexical) and not exists(select 1 from semantic))
 ), diversified as (
  select *,row_number() over(partition by bookmark_id order by fused_score desc,hits desc,chunk_id) source_rank from fused
 ) select chunk_id,bookmark_id,title,url,content,fused_score,source_hash,lr,sr from diversified where source_rank<=3 order by fused_score desc,hits desc,chunk_id limit 60;
$$;

revoke all on function public.scoped_knowledge_candidates(text,extensions.vector,text,uuid[]) from public,anon;
grant execute on function public.scoped_knowledge_candidates(text,extensions.vector,text,uuid[]) to authenticated;


-- Optional, immutable context for new scoped conversations. Existing conversations stay unchanged.
alter table public.knowledge_conversations add column scope_ids uuid[];
alter table public.knowledge_conversations add constraint conversation_scope_limit check(scope_ids is null or cardinality(scope_ids) between 1 and 2000);
create function public.append_scoped_knowledge_conversation(conversation uuid,expected_version integer,question text,answer text,citations jsonb,scope_ids uuid[]) returns integer
language plpgsql security definer set search_path=public,pg_temp as $$
declare owner uuid:=auth.uid(); previous public.knowledge_conversations; result integer; normalized uuid[];
begin
 if owner is null or cardinality(scope_ids) is null or cardinality(scope_ids) not between 1 and 2000 then return null;end if;
 select array_agg(distinct item order by item) into normalized from unnest(scope_ids)item;
 if exists(select 1 from unnest(scope_ids)item where item is null or not exists(select 1 from public.bookmarks b where b.id=item and b.user_id=owner and b.deleted_at is null)) then return null;end if;
 select * into previous from public.knowledge_conversations where id=conversation and user_id=owner for update;
 if found and previous.scope_ids is distinct from normalized then return null;end if;
 if jsonb_typeof(citations)<>'array' or exists(select 1 from jsonb_array_elements(citations)c where not(coalesce(c->>'bookmark_id','')=any(normalized::text[]))) then return null;end if;
 result:=public.append_knowledge_conversation(conversation,expected_version,question,answer,citations);
 if result is not null then update public.knowledge_conversations set scope_ids=normalized where id=conversation and user_id=owner;end if;
 return result;
end;$$;
revoke all on function public.append_scoped_knowledge_conversation(uuid,integer,text,text,jsonb,uuid[]) from public,anon;
grant execute on function public.append_scoped_knowledge_conversation(uuid,integer,text,text,jsonb,uuid[]) to authenticated;

-- Legacy RPC callers must also respect a conversation’s frozen scope.
create or replace function public.append_knowledge_conversation(conversation uuid,expected_version integer,question text,answer text,citations jsonb) returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare owner uuid:=auth.uid();thread public.knowledge_conversations;begin
 if owner is null or question is null or answer is null or length(question)=0 or jsonb_typeof(citations)<>'array' or pg_column_size(citations)>30000 or length(question)>240 or length(answer)>2400 or jsonb_array_length(citations)>20 then return null;end if;
 select * into thread from public.knowledge_conversations where id=conversation and user_id=owner for update;
 if found then if thread.version<>expected_version or thread.version>=20 then return null;end if;
 elsif expected_version<>0 then return null;
 else if (select count(*) from public.knowledge_conversations where user_id=owner)>=500 then return null;end if;insert into public.knowledge_conversations(id,user_id,title) values(conversation,owner,left(question,60)) on conflict(id) do nothing;
 select * into thread from public.knowledge_conversations where id=conversation and user_id=owner for update;if not found or thread.version<>0 then return null;end if;end if;
 if thread.scope_ids is not null and exists(select 1 from jsonb_array_elements(citations)c where not(coalesce(c->>'bookmark_id','')=any(thread.scope_ids::text[]))) then return null;end if;
 if exists(select 1 from jsonb_array_elements(citations)c where not exists(select 1 from public.bookmarks b join public.bookmark_chunks k on k.bookmark_id=b.id where b.user_id=owner and b.deleted_at is null and b.id::text=c->>'bookmark_id' and k.id::text=c->>'chunk_id' and b.source_hash=c->>'source_hash' and k.source_hash=b.source_hash and length(c->>'quote')>=8 and strpos(k.content,c->>'quote')>0)) then return null;end if;
 update public.knowledge_conversations set version=version+1,turns=turns||jsonb_build_array(jsonb_build_object('question',question,'answer',answer,'citations',citations,'created_at',now())),updated_at=now() where id=conversation and user_id=owner;return thread.version+1;
end;$$;
