-- Sharing is an explicit, immutable snapshot. Nothing grants public table access.
create table public.collection_shares(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 token text not null unique check(token ~ '^[A-Za-z0-9_-]{43}$'),title text not null,
 scope jsonb not null,item_count integer not null check(item_count between 1 and 10000),snapshot jsonb not null,
 created_at timestamptz not null default now(),revoked_at timestamptz,
 check(octet_length(snapshot::text)<=16777216)
);
create index collection_shares_owner on public.collection_shares(user_id,created_at desc);
alter table public.collection_shares enable row level security;
revoke all on public.collection_shares from public,anon,authenticated;
grant select on public.collection_shares to authenticated;
grant update(revoked_at) on public.collection_shares to authenticated;
grant all on public.collection_shares to service_role;
create policy share_owner_read on public.collection_shares for select to authenticated using((select auth.uid())=user_id);
create policy share_owner_revoke on public.collection_shares for update to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);

create table public.collection_share_imports(
 share_id uuid not null references public.collection_shares(id) on delete cascade,user_id uuid not null references auth.users(id) on delete cascade,
 item_key text not null,bookmark_id uuid references public.bookmarks(id) on delete set null,created_at timestamptz not null default now(),
 primary key(share_id,user_id,item_key)
);
create index collection_share_imports_owner on public.collection_share_imports(user_id);
create index collection_share_imports_bookmark on public.collection_share_imports(bookmark_id);
alter table public.collection_share_imports enable row level security;
revoke all on public.collection_share_imports from public,anon,authenticated;
grant select on public.collection_share_imports to authenticated;
grant all on public.collection_share_imports to service_role;
create policy share_import_owner on public.collection_share_imports for select to authenticated using((select auth.uid())=user_id);

-- Only the authenticated application server can call this invoker function.
-- Recipient identity is always supplied by the validated session, never the browser body.
create function public.import_collection_share(share_token text,recipient uuid,start_at integer default 0) returns jsonb
language plpgsql security invoker set search_path=public,pg_temp as $$
declare s public.collection_shares; item jsonb; b uuid; existing uuid; kind text; address text; key text; material text; hash text; added integer:=0; skipped integer:=0; finish integer; total integer;
begin
 if recipient is null or start_at<0 then raise exception 'invalid import';end if;
 select * into s from public.collection_shares where token=share_token and revoked_at is null for share;
 if not found then raise exception 'share unavailable';end if;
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
  insert into public.bookmark_edges(user_id,source_id,target_id,score,kind)
  select recipient,least(a.bookmark_id,b.bookmark_id),greatest(a.bookmark_id,b.bookmark_id),e.score,e.kind
  from jsonb_to_recordset(coalesce(s.snapshot->'relations','[]')) e(source text,target text,score double precision,kind text)
  join public.collection_share_imports a on a.share_id=s.id and a.user_id=recipient and a.item_key=e.source
  join public.collection_share_imports b on b.share_id=s.id and b.user_id=recipient and b.item_key=e.target
  where a.bookmark_id is not null and b.bookmark_id is not null and a.bookmark_id<>b.bookmark_id on conflict do nothing;
 end if;
 return jsonb_build_object('added',added,'duplicates',skipped,'next',finish,'total',total,'done',finish>=total);
end $$;
revoke all on function public.import_collection_share(text,uuid,integer) from public,anon,authenticated;
grant execute on function public.import_collection_share(text,uuid,integer) to service_role;
