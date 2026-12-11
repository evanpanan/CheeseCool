grant usage on schema internal to service_role;
create table public.bookmark_annotations(
 id uuid primary key,user_id uuid not null references auth.users(id) on delete cascade,bookmark_id uuid not null,source_hash text not null,
 start_pos integer not null check(start_pos>=0),end_pos integer not null check(end_pos>start_pos),quote text not null check(length(quote) between 1 and 4000),comment text not null default '' check(length(comment)<=5000),
 version integer not null default 1 check(version>0),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),deleted_at timestamptz,
 foreign key(user_id,bookmark_id) references public.bookmarks(user_id,id) on delete cascade,
 foreign key(bookmark_id,source_hash) references public.bookmark_sources(bookmark_id,source_hash) on delete cascade
);
create index bookmark_annotations_source on public.bookmark_annotations(user_id,bookmark_id,source_hash,start_pos) where deleted_at is null;
alter table public.bookmark_annotations enable row level security;
revoke all on public.bookmark_annotations from public,anon,authenticated;
grant select on public.bookmark_annotations to authenticated;grant all on public.bookmark_annotations to service_role;
create policy own_annotations on public.bookmark_annotations for select to authenticated using((select auth.uid())=user_id);
create function internal.save_bookmark_annotation(annotation_id uuid,record_id uuid,expected_hash text,quote_start integer,quote_end integer,quoted text,note text,expected_version integer,remove_annotation boolean default false)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare owner_id uuid:=auth.uid();a public.bookmark_annotations;source text;
begin
 if owner_id is null then raise exception 'Authentication required';end if;
 if annotation_id is null or record_id is null or expected_hash is null or expected_hash!~'^[a-f0-9]{64}$' or expected_version is null or expected_version<0 or quote_start is null or quote_start<0 or quote_end is null or quote_end<=quote_start or quoted is null or length(quoted) not between 1 and 4000 or note is null or length(note)>5000 then raise exception 'Invalid annotation';end if;
 perform pg_advisory_xact_lock(hashtextextended('annotation:'||record_id::text,0));
 if not exists(select 1 from public.bookmarks where id=record_id and user_id=owner_id and deleted_at is null) then raise exception 'Annotation source unavailable';end if;
 select * into a from public.bookmark_annotations where id=annotation_id for update;
 if found then
  if a.user_id<>owner_id or a.bookmark_id<>record_id or a.source_hash<>expected_hash or a.start_pos<>quote_start or a.end_pos<>quote_end or a.quote<>quoted then raise exception 'Annotation unavailable';end if;
  if remove_annotation and a.deleted_at is not null then return jsonb_build_object('id',a.id,'version',a.version);end if;
  if a.deleted_at is not null then raise exception 'ANNOTATION_CONFLICT';end if;
  if not remove_annotation and a.comment=note then return jsonb_build_object('id',a.id,'version',a.version);end if;
  if a.version<>expected_version then raise exception 'ANNOTATION_CONFLICT';end if;
  update public.bookmark_annotations set comment=note,version=version+1,updated_at=now(),deleted_at=case when remove_annotation then now() else null end where id=a.id;
  return jsonb_build_object('id',a.id,'version',a.version+1);
 end if;
 if remove_annotation or expected_version<>0 then raise exception 'ANNOTATION_CONFLICT';end if;
 select extracted_content into source from public.bookmark_sources where bookmark_id=record_id and user_id=owner_id and source_hash=expected_hash;
 if source is null or substring(source from quote_start+1 for quote_end-quote_start)<>quoted then raise exception 'Quote does not match archived source';end if;
 if (select count(*) from public.bookmark_annotations where user_id=owner_id and bookmark_id=record_id and source_hash=expected_hash and deleted_at is null)>=100 then raise exception 'Annotation limit reached';end if;
 insert into public.bookmark_annotations(id,user_id,bookmark_id,source_hash,start_pos,end_pos,quote,comment) values(annotation_id,owner_id,record_id,expected_hash,quote_start,quote_end,quoted,note);
 return jsonb_build_object('id',annotation_id,'version',1);
end $$;
revoke all on function internal.save_bookmark_annotation(uuid,uuid,text,integer,integer,text,text,integer,boolean) from public,anon;
grant execute on function internal.save_bookmark_annotation(uuid,uuid,text,integer,integer,text,text,integer,boolean) to authenticated;
create function public.save_bookmark_annotation(annotation_id uuid,record_id uuid,expected_hash text,quote_start integer,quote_end integer,quoted text,note text,expected_version integer,remove_annotation boolean default false)
returns jsonb language sql security invoker set search_path=public,pg_temp as $$select internal.save_bookmark_annotation(annotation_id,record_id,expected_hash,quote_start,quote_end,quoted,note,expected_version,remove_annotation)$$;
revoke all on function public.save_bookmark_annotation(uuid,uuid,text,integer,integer,text,text,integer,boolean) from public,anon;
grant execute on function public.save_bookmark_annotation(uuid,uuid,text,integer,integer,text,text,integer,boolean) to authenticated;

-- Raw access keys are never stored, backed up, or exposed through the Data API.
create table internal.knowledge_access_tokens(
 id uuid primary key,user_id uuid not null references auth.users(id) on delete cascade,label text not null check(length(label) between 1 and 80),token_hash text not null unique check(token_hash~'^[a-f0-9]{64}$'),display_hint text not null,
 all_records boolean not null default false,record_ids uuid[] not null default '{}',include_notes boolean not null default false,
 created_at timestamptz not null default now(),expires_at timestamptz not null,revoked_at timestamptz,last_used_at timestamptz,
 window_start timestamptz not null default now(),window_calls integer not null default 0,
 check((all_records and cardinality(record_ids)=0) or (not all_records and cardinality(record_ids) between 1 and 1000))
);
create index knowledge_access_tokens_owner on internal.knowledge_access_tokens(user_id,created_at desc);
alter table internal.knowledge_access_tokens enable row level security;
revoke all on internal.knowledge_access_tokens from public,anon,authenticated;grant all on internal.knowledge_access_tokens to service_role;
create function internal.manage_ai_access(operation text,payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare owner_id uuid:=auth.uid();ids uuid[];identifier uuid;days integer;every_record boolean;result jsonb;
begin
 if owner_id is null then raise exception 'Authentication required';end if;
 if operation='list' then return (select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from (select id,label,display_hint,all_records,record_ids,include_notes,created_at,expires_at,revoked_at,last_used_at from internal.knowledge_access_tokens where user_id=owner_id order by (revoked_at is null and expires_at>now()) desc,created_at desc limit 100)t);end if;
 identifier:=(payload->>'id')::uuid;
 if operation='revoke' then update internal.knowledge_access_tokens set revoked_at=coalesce(revoked_at,now()) where id=identifier and user_id=owner_id;return jsonb_build_object('ok',found);end if;
 if operation<>'create' or identifier is null or payload->>'label' is null or length(btrim(payload->>'label')) not between 1 and 80 or payload->>'hash' is null or payload->>'hash'!~'^[a-f0-9]{64}$' or payload->>'hint' is null or length(payload->>'hint')>30 then raise exception 'Invalid access settings';end if;
 days:=(payload->>'days')::integer;every_record:=coalesce((payload->>'all')::boolean,false);
 if days not in(1,7,30) then raise exception 'Invalid expiry';end if;
 select coalesce(array_agg(distinct value::uuid),'{}') into ids from jsonb_array_elements_text(coalesce(payload->'ids','[]'));
 if (every_record and cardinality(ids)<>0) or (not every_record and (cardinality(ids) not between 1 and 1000 or (select count(*) from public.bookmarks where user_id=owner_id and deleted_at is null and id=any(ids))<>cardinality(ids))) then raise exception 'Invalid access scope';end if;
 perform pg_advisory_xact_lock(hashtextextended('ai-access:'||owner_id::text,0));
 if exists(select 1 from internal.knowledge_access_tokens where id=identifier) then raise exception 'ACCESS_ALREADY_CREATED';end if;
 if (select count(*) from internal.knowledge_access_tokens where user_id=owner_id and revoked_at is null and expires_at>now())>=20 then raise exception 'Access limit reached';end if;
 insert into internal.knowledge_access_tokens(id,user_id,label,token_hash,display_hint,all_records,record_ids,include_notes,expires_at) values(identifier,owner_id,btrim(payload->>'label'),payload->>'hash',payload->>'hint',every_record,ids,coalesce((payload->>'notes')::boolean,false),now()+make_interval(days=>days));
 return jsonb_build_object('id',identifier,'expires_in_days',days);
end $$;
revoke all on function internal.manage_ai_access(text,jsonb) from public,anon;grant execute on function internal.manage_ai_access(text,jsonb) to authenticated;
create function public.manage_ai_access(operation text,payload jsonb default '{}') returns jsonb language sql security invoker set search_path=public,pg_temp as $$select internal.manage_ai_access(operation,payload)$$;
revoke all on function public.manage_ai_access(text,jsonb) from public,anon;grant execute on function public.manage_ai_access(text,jsonb) to authenticated;

create function internal.context_excerpt(material text,terms text[]) returns text language sql immutable security invoker set search_path=pg_catalog as $$
 select substring(coalesce(material,'') from greatest(1,coalesce((select min(case when term~'^[a-z0-9]+$' then nullif(regexp_instr(lower(coalesce(material,'')),'(^|[^a-z0-9])'||term||'([^a-z0-9]|$)'),0) else nullif(strpos(lower(coalesce(material,'')),term),0) end) from unnest(terms) term),1)-320) for 2000);
$$;
revoke all on function internal.context_excerpt(text,text[]) from public,anon,authenticated;
grant execute on function internal.context_excerpt(text,text[]) to service_role;

create function internal.read_ai_context(access_hash text,operation text,query_text text default '',record_id uuid default null,part_offset integer default 0,part_size integer default 3000,expected_hash text default null,part_field text default 'original',archive_hash text default null)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare t internal.knowledge_access_tokens;b public.bookmarks;terms text[];material text;result jsonb;field_hash text;source_version text;
begin
 select * into t from internal.knowledge_access_tokens where token_hash=access_hash and revoked_at is null and expires_at>now() for update;
 if not found then raise exception 'CTX_UNAUTHORIZED';end if;
 if t.window_start<now()-interval '1 minute' then t.window_start:=now();t.window_calls:=0;end if;
 if t.window_calls>=60 then raise exception 'CTX_RATE';end if;
 update internal.knowledge_access_tokens set window_start=t.window_start,window_calls=t.window_calls+1,last_used_at=now() where id=t.id;
 if operation='probe' then return jsonb_build_object('read_only',true,'expires_at',t.expires_at);end if;
 if operation='read' then
  if part_offset<0 or part_size not between 1 and 6000 or part_field not in('original','notes','annotations') then raise exception 'CTX_INPUT';end if;
  select * into b from public.bookmarks where id=record_id and user_id=t.user_id and deleted_at is null and (t.all_records or id=any(t.record_ids));
  if not found or (part_field in('notes','annotations') and not t.include_notes) then raise exception 'CTX_FORBIDDEN';end if;
  if part_field='annotations' then
   select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from(select id,source_hash,start_pos,end_pos,quote,comment,version,updated_at from public.bookmark_annotations where user_id=t.user_id and bookmark_id=b.id and deleted_at is null order by updated_at,id)x;
   field_hash:=encode(sha256(convert_to(result::text,'UTF8')),'hex');
   if (part_offset>0 and expected_hash is null) or (expected_hash is not null and expected_hash<>field_hash) then raise exception 'CTX_CHANGED';end if;
   return jsonb_build_object('id',b.id,'title',b.title,'field','annotations','content_hash',field_hash,'offset',part_offset,'next',case when jsonb_array_length(result)>part_offset+20 then part_offset+20 else null end,'items',(select coalesce(jsonb_agg(value),'[]'::jsonb) from jsonb_array_elements(result) with ordinality q(value,n) where n>part_offset and n<=part_offset+20));
  end if;
  material:=case when part_field='notes' then coalesce(b.notes,'') else coalesce(b.content,'') end;
  source_version:=b.source_hash;
  if archive_hash is not null and part_field='original' then select extracted_content into material from public.bookmark_sources where user_id=t.user_id and bookmark_id=b.id and source_hash=archive_hash;if material is null then raise exception 'CTX_FORBIDDEN';end if;source_version:=archive_hash;end if;
  field_hash:=encode(sha256(convert_to(material,'UTF8')),'hex');
  if (part_offset>0 and expected_hash is null) or (expected_hash is not null and expected_hash<>field_hash) then raise exception 'CTX_CHANGED';end if;
  return jsonb_build_object('id',b.id,'title',b.title,'field',part_field,'content',substring(material from part_offset+1 for part_size),'offset',part_offset,'next',case when length(material)>part_offset+part_size then part_offset+part_size else null end,'total_characters',length(material),'content_hash',field_hash,'source_hash',source_version,'record_type',b.record_type,'url',case when b.record_type='web' then coalesce(b.final_url,b.original_url) else null end,'notes_available',t.include_notes,'references',(select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('target_id',r->>'target_id','relation',r->>'relation','quote',r->>'quote','source_hash',r->>'source_hash'))),'[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(b.attributes->'workspace_refs')='array' then b.attributes->'workspace_refs' else '[]'::jsonb end) r where exists(select 1 from public.bookmarks x where x.id::text=r->>'target_id' and x.user_id=t.user_id and x.deleted_at is null and (t.all_records or x.id=any(t.record_ids)))));
 end if;
 if operation<>'search' or length(query_text) not between 1 and 240 then raise exception 'CTX_INPUT';end if;
 terms:=array(select value from regexp_split_to_table(query_text,'\s+') value where value<>'' limit 12);
 with candidates as (
  select bk.id,bk.title,bk.created_at,bk.source_hash,bk.record_type,coalesce(bk.content,'') as original_text,coalesce(nullif(bk.ai_summary,''),bk.summary,'') as summary_text,bk.notes,
   exists(select 1 from unnest(terms) term where public.bookmark_term_matches(bk.title,term)) as title_hit,
   exists(select 1 from unnest(terms) term where public.bookmark_term_matches(coalesce(bk.content,''),term)) as original_hit,
   exists(select 1 from unnest(terms) term where public.bookmark_term_matches(coalesce(nullif(bk.ai_summary,''),bk.summary,''),term)) as summary_hit,
   t.include_notes and exists(select 1 from unnest(terms) term where public.bookmark_term_matches(bk.notes,term)) as notes_hit,
   case when t.include_notes then (select a.comment from public.bookmark_annotations a where a.user_id=t.user_id and a.bookmark_id=bk.id and a.deleted_at is null and exists(select 1 from unnest(terms) term where public.bookmark_term_matches(a.comment,term)) order by a.updated_at desc limit 1) end as annotation_text
  from public.bookmarks bk where bk.user_id=t.user_id and bk.deleted_at is null and (t.all_records or bk.id=any(t.record_ids))
 ) select coalesce(jsonb_agg(to_jsonb(s)),'[]'::jsonb) into result from (
  select id,title,left(summary_text,800) as summary,source_hash,record_type,
   case when title_hit then 'title' when original_hit then 'original' when summary_hit then 'summary' when notes_hit then 'notes' else 'annotation' end as matched_field,
   internal.context_excerpt(case when title_hit then original_text when original_hit then original_text when summary_hit then summary_text when notes_hit then notes else annotation_text end,terms) as excerpt
  from candidates where title_hit or original_hit or summary_hit or notes_hit or annotation_text is not null
  order by title_hit desc,created_at desc,id limit 20
 )s;
 return jsonb_build_object('items',result,'limit',20,'may_have_more',jsonb_array_length(result)=20,'mode','keyword','read_only',true);
end $$;
revoke all on function internal.read_ai_context(text,text,text,uuid,integer,integer,text,text,text) from public,anon,authenticated;grant execute on function internal.read_ai_context(text,text,text,uuid,integer,integer,text,text,text) to service_role;
create function public.read_ai_context(access_hash text,operation text,query_text text default '',record_id uuid default null,part_offset integer default 0,part_size integer default 3000,expected_hash text default null,part_field text default 'original',archive_hash text default null) returns jsonb language sql security invoker set search_path=public,pg_temp as $$select internal.read_ai_context(access_hash,operation,query_text,record_id,part_offset,part_size,expected_hash,part_field,archive_hash)$$;
revoke all on function public.read_ai_context(text,text,text,uuid,integer,integer,text,text,text) from public,anon,authenticated;grant execute on function public.read_ai_context(text,text,text,uuid,integer,integer,text,text,text) to service_role;

create or replace function public.enqueue_knowledge_backup(owner_id uuid) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare backup_record_id uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended('backup:'||owner_id::text,0));
 select id into backup_record_id from public.knowledge_backups where user_id=owner_id and day=current_date;
 if backup_record_id is not null then return backup_record_id;end if;
 insert into public.knowledge_backups(user_id) values(owner_id) returning id into backup_record_id;
 insert into public.knowledge_backup_rows(backup_id,table_name,payload)
select backup_record_id,'bookmarks',to_jsonb(t) from public.bookmarks t where t.user_id=owner_id
 union all
select backup_record_id,'bookmark_sources',to_jsonb(t) from public.bookmark_sources t where t.user_id=owner_id
 union all
select backup_record_id,'bookmark_annotations',to_jsonb(t) from public.bookmark_annotations t where t.user_id=owner_id
 union all
select backup_record_id,'bookmark_derivations',to_jsonb(t) from public.bookmark_derivations t where t.user_id=owner_id
 union all
select backup_record_id,'bookmark_chunks',to_jsonb(t) from public.bookmark_chunks t where t.user_id=owner_id
 union all
select backup_record_id,'bookmark_piece_summaries',to_jsonb(t) from public.bookmark_piece_summaries t where t.user_id=owner_id
 union all
select backup_record_id,'bookmark_edges',to_jsonb(t) from public.bookmark_edges t where t.user_id=owner_id
 union all
select backup_record_id,'bookmark_assets',to_jsonb(t) from public.bookmark_assets t where t.user_id=owner_id
 union all
select backup_record_id,'knowledge_insights',to_jsonb(t) from public.knowledge_insights t where t.user_id=owner_id
 union all
select backup_record_id,'knowledge_entities',to_jsonb(t) from public.knowledge_entities t where t.user_id=owner_id
 union all
select backup_record_id,'knowledge_entity_revisions',to_jsonb(t) from public.knowledge_entity_revisions t where t.user_id=owner_id
 union all
select backup_record_id,'knowledge_entity_updates',to_jsonb(t) from public.knowledge_entity_updates t where t.user_id=owner_id
 union all
select backup_record_id,'bookmark_relation_analyses',to_jsonb(t) from public.bookmark_relation_analyses t where t.user_id=owner_id
 union all select backup_record_id,'knowledge_enrichment_jobs',to_jsonb(t) from public.knowledge_enrichment_jobs t where t.user_id=owner_id
 union all select backup_record_id,'knowledge_discoveries',to_jsonb(t) from public.knowledge_discoveries t where t.user_id=owner_id
 union all select backup_record_id,'knowledge_conversations',to_jsonb(t) from public.knowledge_conversations t where t.user_id=owner_id
 union all select backup_record_id,'knowledge_source_tasks',to_jsonb(t) from public.knowledge_source_tasks t where t.user_id=owner_id
 union all select backup_record_id,'knowledge_source_watches',to_jsonb(t) from public.knowledge_source_watches t where t.user_id=owner_id
 union all select backup_record_id,'knowledge_refresh_candidates',to_jsonb(t) from public.knowledge_refresh_candidates t where t.user_id=owner_id;
 return backup_record_id;
end;
$$;


create or replace function public.commit_knowledge_restore(restore_id uuid) returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare owner uuid;tbl text;cols text;row_count integer:=0;added integer;
begin
 select user_id into owner from public.knowledge_restore_sessions where id=restore_id for update;
 if owner is null then raise exception 'Restore session missing';end if;
 perform pg_advisory_xact_lock(hashtextextended('restore:'||owner::text,0));
 perform set_config('cheesecool.restoring','on',true);
 if exists(select 1 from public.bookmarks where user_id=owner) then raise exception 'Restore target must be empty';end if;
 if exists(select 1 from public.knowledge_restore_rows where session_id=restore_id and (payload->>'user_id' is distinct from owner::text or table_name not in('bookmarks','bookmark_sources','bookmark_annotations','bookmark_derivations','bookmark_chunks','bookmark_piece_summaries','bookmark_edges','bookmark_assets','knowledge_insights','knowledge_entities','knowledge_entity_revisions','knowledge_entity_updates','bookmark_relation_analyses','knowledge_enrichment_jobs','knowledge_discoveries','knowledge_conversations','knowledge_source_tasks','knowledge_source_watches','knowledge_refresh_candidates'))) then raise exception 'Invalid restore scope';end if;
 foreach tbl in array array['bookmarks','bookmark_sources','bookmark_annotations','bookmark_derivations','bookmark_chunks','bookmark_piece_summaries','bookmark_edges','bookmark_assets','knowledge_insights','knowledge_entities','knowledge_entity_revisions','knowledge_entity_updates','bookmark_relation_analyses','knowledge_enrichment_jobs','knowledge_discoveries','knowledge_conversations','knowledge_source_tasks','knowledge_source_watches','knowledge_refresh_candidates'] loop
 select string_agg(quote_ident(column_name),',' order by ordinal_position) into cols from information_schema.columns where table_schema='public' and table_name=tbl and is_generated='NEVER' and is_identity='NO';
 -- merged_into can refer to a later entity, set after all entity inserts.
 if tbl='knowledge_entities' then
 execute format('insert into public.%I(%s) select %s from public.knowledge_restore_rows r cross join lateral jsonb_populate_record(null::public.%I,r.payload||jsonb_build_object(''merged_into'',null)) p where r.session_id=$1 and r.table_name=$2',tbl,cols,(select string_agg('p.'||quote_ident(column_name),',' order by ordinal_position) from information_schema.columns where table_schema='public' and table_name=tbl and is_generated='NEVER' and is_identity='NO'),tbl) using restore_id,tbl;
 else
 execute format('insert into public.%I(%s) select %s from public.knowledge_restore_rows r cross join lateral jsonb_populate_record(null::public.%I,r.payload) p where r.session_id=$1 and r.table_name=$2',tbl,cols,(select string_agg('p.'||quote_ident(column_name),',' order by ordinal_position) from information_schema.columns where table_schema='public' and table_name=tbl and is_generated='NEVER' and is_identity='NO'),tbl) using restore_id,tbl;
 end if;
 get diagnostics added=row_count;row_count:=row_count+added;
 end loop;
 update public.knowledge_entities e set merged_into=(r.payload->>'merged_into')::uuid from public.knowledge_restore_rows r where r.session_id=restore_id and r.table_name='knowledge_entities' and e.id=(r.payload->>'id')::uuid and e.user_id=owner;
 update public.bookmark_jobs j set state=case when b.status='indexed' then 'complete' else 'queued' end,stage=case when b.status='indexed' then 'complete' else 'extract' end from public.bookmarks b where b.user_id=owner and j.bookmark_id=b.id;
 update public.knowledge_enrichment_jobs set state=case when state='running' then 'queued' else state end,lease_token=null,lease_until=null,available_at=now() where user_id=owner;
 update public.knowledge_source_tasks set state=case when state='running' then 'queued' else state end,lease_token=null,lease_until=null,available_at=now() where user_id=owner;
 delete from public.knowledge_restore_sessions where id=restore_id;return row_count;
end;$$;
