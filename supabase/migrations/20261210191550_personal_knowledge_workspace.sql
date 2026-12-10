-- Personal compositions reuse existing original/version/backup lifecycles.
create index if not exists bookmarks_workspace_refs on public.bookmarks using gin ((attributes->'workspace_refs') jsonb_path_ops);
create index if not exists bookmarks_workspace_kind on public.bookmarks(user_id,(attributes->>'workspace_kind'),created_at desc) where deleted_at is null;
alter table public.bookmark_edges drop constraint if exists bookmark_edges_kind_check;
alter table public.bookmark_edges add constraint bookmark_edges_kind_check check(kind in('tag','semantic','manual'));
create function internal.save_workspace_record(record_id uuid,record_title text,record_content text,record_kind text,record_refs jsonb,expected_version integer,record_query text default '')
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare owner_id uuid:=auth.uid();b public.bookmarks;h text;link text;r jsonb;target public.bookmarks;v integer;attrs jsonb;
begin
 if owner_id is null then raise exception 'Authentication required';end if;
 if record_id is null or record_kind not in('note','collection') or record_title is null or length(btrim(record_title))=0 or length(record_title)>240 or record_content is null or length(record_content)>500000 or octet_length(record_content)>1800000 or record_query is null or length(record_query)>240 or (record_kind='note' and record_query<>'') or record_refs is null or jsonb_typeof(record_refs)<>'array' or jsonb_array_length(record_refs)>200 or octet_length(record_refs::text)>64000 or expected_version is null or expected_version<0 then raise exception 'Invalid composition';end if;
 if length(btrim(record_content))=0 and record_kind='note' then raise exception 'Content required';end if;
 select coalesce(jsonb_agg(value||jsonb_build_object('target_id',(value->>'target_id')::uuid)),'[]'::jsonb) into record_refs from jsonb_array_elements(record_refs);
 if (select count(distinct value->>'target_id') from jsonb_array_elements(record_refs))<>jsonb_array_length(record_refs) then raise exception 'Invalid reference';end if;
 -- Serialize same-ID create retries as well as concurrent updates.
 perform pg_advisory_xact_lock(hashtextextended(record_id::text,0));
 select * into b from public.bookmarks where id=record_id for update;
 if found and (b.user_id<>owner_id or b.deleted_at is not null or b.record_type not in('note','knowledge_note')) then raise exception 'Composition unavailable';end if;
 h:=encode(sha256(convert_to(record_content,'UTF8')),'hex');
 if b.id is not null then
  v:=coalesce((b.attributes->>'workspace_version')::integer,0);
  if expected_version<>v then
   if b.title=record_title and coalesce(b.content,'')=record_content and b.attributes->'workspace_refs'=record_refs and b.attributes->>'workspace_kind'=record_kind and coalesce(b.attributes->>'workspace_query','')=record_query then return jsonb_build_object('id',b.id,'version',v,'source_hash',b.source_hash);end if;
   raise exception 'WORKSPACE_CONFLICT';
  end if;
 else v:=0;if expected_version<>0 then raise exception 'WORKSPACE_CONFLICT';end if;
 end if;
 for r in select value from jsonb_array_elements(record_refs) loop
  if jsonb_typeof(r)<>'object' or r->>'target_id' is null or r->>'target_id'=record_id::text or coalesce(r->>'relation','reference') not in('reference','support','contradict') then raise exception 'Invalid reference';end if;
  if coalesce(b.attributes->'workspace_refs','[]'::jsonb) @> jsonb_build_array(r) then continue;end if;
  select * into target from public.bookmarks where id=(r->>'target_id')::uuid and user_id=owner_id and deleted_at is null;
  if not found then if coalesce(b.attributes->'workspace_refs','[]'::jsonb) @> jsonb_build_array(r) then continue;end if;raise exception 'Reference unavailable';end if;
  if coalesce(r->>'quote','')<>'' then
   if length(r->>'quote')<4 or length(r->>'quote')>4000 or r->>'source_hash' is null or not exists(select 1 from public.bookmark_sources where user_id=owner_id and bookmark_id=target.id and source_hash=r->>'source_hash' and strpos(extracted_content,r->>'quote')>0) then raise exception 'Quote not found in source';end if;
  end if;
 end loop;
 attrs:=coalesce(b.attributes,'{}'::jsonb)||jsonb_build_object('workspace_query',record_query,'workspace_kind',record_kind,'workspace_refs',record_refs,'workspace_version',v+1,'workspace_edited_at',now());
 if b.id is null then
  if not public.consume_knowledge_quota('capture') then raise exception 'Capture quota exhausted';end if;
  link:='https://cheese-cool.vercel.app/document/'||record_id::text;
  insert into public.bookmarks(id,user_id,original_url,canonical_url,platform,title,summary,content,source_hash,status,record_type,attributes,title_edited_at,user_edited_at)
  values(record_id,owner_id,link,link,'web',record_title,left(record_content,800),record_content,h,case when record_content='' then 'limited' else 'extracted' end,'note',attrs,now(),now());
 else
  link:=b.original_url;
  update public.bookmarks set title=record_title,title_edited_at=case when title<>record_title then now() else title_edited_at end,user_edited_at=now(),summary=left(record_content,800),content=record_content,source_hash=h,attributes=attrs,ai_summary=case when source_hash is distinct from h then null else ai_summary end,status=case when source_hash is distinct from h then case when record_content='' then 'limited' else 'extracted' end else status end where id=record_id and user_id=owner_id;
 end if;
 insert into public.bookmark_sources(user_id,bookmark_id,source_hash,source_url,raw_content,extracted_content,media_type,origin,metadata)
 values(owner_id,record_id,h,link,record_content,record_content,'text/plain','user',jsonb_build_object('title',record_title,'record_type','note','workspace_kind',record_kind)) on conflict(bookmark_id,source_hash) do nothing;
 return jsonb_build_object('id',record_id,'version',v+1,'source_hash',h);
end $$;
revoke all on function internal.save_workspace_record(uuid,text,text,text,jsonb,integer,text) from public,anon;
grant usage on schema internal to authenticated;
grant execute on function internal.save_workspace_record(uuid,text,text,text,jsonb,integer,text) to authenticated;
create function public.save_workspace_record(record_id uuid,record_title text,record_content text,record_kind text,record_refs jsonb,expected_version integer,record_query text default '')
returns jsonb language sql security invoker set search_path=public,pg_temp as $$
 select internal.save_workspace_record(record_id,record_title,record_content,record_kind,record_refs,expected_version,record_query);
$$;
revoke all on function public.save_workspace_record(uuid,text,text,text,jsonb,integer,text) from public,anon;
grant execute on function public.save_workspace_record(uuid,text,text,text,jsonb,integer,text) to authenticated;

-- Import only the public webpage constellation chosen by the recipient. The original share stays unchanged.
create or replace function public.import_collection_share_subset(share_token text,recipient uuid,item_keys text[],start_at integer default 0) returns jsonb
language plpgsql security invoker set search_path=public,pg_temp as $$
declare s public.collection_shares; item jsonb; b uuid; existing uuid; kind text; address text; key text; material text; hash text; added integer:=0; skipped integer:=0; finish integer; total integer;
begin
 if recipient is null or start_at<0 then raise exception 'invalid import';end if;
 select * into s from public.collection_shares where token=share_token and revoked_at is null for share;
 if not found then raise exception 'share unavailable';end if;
 if item_keys is null or cardinality(item_keys)<1 or cardinality(item_keys)>10000 or exists(select 1 from unnest(item_keys) k where not exists(select 1 from jsonb_array_elements(s.snapshot->'items') i where i->>'id'=k)) then raise exception 'invalid share subset';end if;
 s.snapshot:=jsonb_set(s.snapshot,'{items}',(select jsonb_agg(i order by array_position(item_keys,i->>'id')) from jsonb_array_elements(s.snapshot->'items') i where i->>'id'=any(item_keys)));
 s.snapshot:=jsonb_set(s.snapshot,'{relations}',(select coalesce(jsonb_agg(e),'[]'::jsonb) from jsonb_array_elements(coalesce(s.snapshot->'relations','[]'::jsonb)) e where e->>'source'=any(item_keys) and e->>'target'=any(item_keys)));

 perform pg_advisory_xact_lock(hashtextextended(s.id::text||recipient::text,0));
 total:=jsonb_array_length(s.snapshot->'items');
 if start_at=0 then select coalesce(min(n)::integer-1,total) into start_at from jsonb_array_elements(s.snapshot->'items') with ordinality x(value,n) where not exists(select 1 from public.collection_share_imports m where m.share_id=s.id and m.user_id=recipient and m.item_key=x.value->>'id');end if;
 finish:=least(start_at+10,total);
 if start_at>total then raise exception 'invalid import offset';end if;
 for item in select value from jsonb_array_elements(s.snapshot->'items') with ordinality x(value,n) where n>start_at and n<=finish loop
  b:=null;existing:=null;
  if exists(select 1 from public.collection_share_imports where share_id=s.id and user_id=recipient and item_key=item->>'id') then skipped:=skipped+1;continue;end if;
  kind:=coalesce(item->>'recordType','web');if kind in ('document','audio','video') then kind:='knowledge_note';end if;material:=coalesce(item->>'original','');hash:=nullif(item->>'hash','');
  if kind='web' then address:=item->>'url';key:=item->>'canonical';if address is null or key is null then insert into public.collection_share_imports(share_id,user_id,item_key) values(s.id,recipient,item->>'id') on conflict do nothing;skipped:=skipped+1;continue;end if;
  else address:='cheesecool://shared/'||s.id||'/'||(item->>'id');key:=address;end if;
  -- The canonical uniqueness constraint handles simultaneous imports from different links.
  insert into public.bookmarks(user_id,original_url,canonical_url,platform,title,summary,ai_summary,tags,content,notes,source_hash,status,record_type,title_edited_at,tags_edited_at,user_edited_at,attributes)
  values(recipient,address,key,coalesce(item->>'platform','web'),item->>'title',coalesce(item->>'sourceSummary',''),case when item->>'summaryKind'='ai' then item->>'summary' else null end,
   array(select jsonb_array_elements_text(coalesce(item->'tags','[]'))),material,coalesce(item->>'notes',''),hash,case when material<>'' then 'extracted' else 'limited' end,kind,now(),now(),now(),jsonb_build_object('shared_collection',s.id,'capture_origin','import','capture_level',coalesce(item->>'captureLevel','shared_material')))
  on conflict(user_id,canonical_url) do nothing returning id into b;
  if b is null then select id into b from public.bookmarks where user_id=recipient and canonical_url=key;skipped:=skipped+1;
  else
   added:=added+1;
   if material<>'' and hash is not null then
    insert into public.bookmark_sources(user_id,bookmark_id,source_hash,source_url,raw_content,extracted_content,media_type,origin,metadata)
    values(recipient,b,hash,address,material,material,'text/plain','import',jsonb_build_object('title',coalesce(item->>'originalTitle',item->>'title'),'capture_level',item->>'captureLevel','shared_collection',s.id));
    update public.bookmark_jobs set stage='index' where bookmark_id=b;
   else update public.bookmark_jobs set state='waiting' where bookmark_id=b;end if;
  end if;
  insert into public.collection_share_imports(share_id,user_id,item_key,bookmark_id) values(s.id,recipient,item->>'id',b) on conflict do nothing;
 end loop;
 if finish>=total then
  -- Reconstruct only newly imported personal references, using the recipient's stable mapping.
  for item in select value from jsonb_array_elements(s.snapshot->'items') loop
   if item->>'workspaceKind' in ('note','collection') then
    update public.bookmarks own set attributes=own.attributes||jsonb_build_object('workspace_kind',item->>'workspaceKind','workspace_version',1,'workspace_refs',(
     select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('target_id',m.bookmark_id,'relation',coalesce(r->>'relation','reference'),'quote',r->>'quote','source_hash',r->>'sourceHash'))),'[]'::jsonb)
     from jsonb_array_elements(coalesce(item->'references','[]'::jsonb)) r join public.collection_share_imports m on m.share_id=s.id and m.user_id=recipient and m.item_key=r->>'target'
     where m.bookmark_id is not null and r->>'target'=any(item_keys)))
    where own.user_id=recipient and own.attributes->>'shared_collection'=s.id::text and own.attributes->>'workspace_version' is null and own.id=(select bookmark_id from public.collection_share_imports where share_id=s.id and user_id=recipient and item_key=item->>'id');
   end if;
  end loop;
  insert into public.bookmark_edges(user_id,source_id,target_id,score,kind)
  select recipient,least(a.bookmark_id,b.bookmark_id),greatest(a.bookmark_id,b.bookmark_id),e.score,e.kind
  from jsonb_to_recordset(coalesce(s.snapshot->'relations','[]')) e(source text,target text,score double precision,kind text)
  join public.collection_share_imports a on a.share_id=s.id and a.user_id=recipient and a.item_key=e.source
  join public.collection_share_imports b on b.share_id=s.id and b.user_id=recipient and b.item_key=e.target
  where a.bookmark_id is not null and b.bookmark_id is not null and a.bookmark_id<>b.bookmark_id on conflict do nothing;
 end if;
 return jsonb_build_object('added',added,'duplicates',skipped,'next',finish,'total',total,'done',finish>=total);
end $$;

-- Full and nested imports use one canonical implementation and retain existing grants.
create or replace function public.import_collection_share(share_token text,recipient uuid,start_at integer default 0) returns jsonb
language plpgsql security invoker set search_path=public,pg_temp as $$
declare keys text[];
begin
 select array(select value->>'id' from jsonb_array_elements(snapshot->'items')) into keys from public.collection_shares where token=share_token and revoked_at is null;
 if keys is null then raise exception 'share unavailable';end if;
 return public.import_collection_share_subset(share_token,recipient,keys,start_at);
end $$;
