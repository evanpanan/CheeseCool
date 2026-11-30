-- One audit per existing record, durable bounded work, no changes to user-edited/browser originals.
create or replace function public.enqueue_capture_audits(owner_id uuid default null) returns integer
language plpgsql security definer set search_path=public,pg_temp as $$
declare b public.bookmarks; affected integer:=0;begin
 for b in select * from public.bookmarks where deleted_at is null and record_type='web' and (owner_id is null or user_id=owner_id) and attributes->>'capture_audit_version' is distinct from '1' order by created_at limit 30 for update skip locked loop
  if b.user_edited_at is not null or b.title_edited_at is not null or b.tags_edited_at is not null or b.attributes->>'capture_origin'='browser' then
   update public.bookmarks set attributes=attributes||jsonb_build_object('capture_audit_version','1','capture_audit_state','protected') where id=b.id;continue;
  end if;
  if exists(select 1 from public.bookmark_jobs where bookmark_id=b.id and state='running' and lease_until>now()) then continue;end if;
  if b.source_hash is null or b.content is null then
   insert into public.bookmark_jobs(user_id,bookmark_id,state) values(b.user_id,b.id,'queued') on conflict(bookmark_id) do update set state='queued',stage='extract',attempts=0,available_at=now(),lease_until=null,lease_token=null,error_code=null,error_message=null,updated_at=now();
  else
   insert into public.knowledge_source_tasks(user_id,bookmark_id,kind,expected_hash,expected_title) values(b.user_id,b.id,'refresh',b.source_hash,b.title)
   on conflict(bookmark_id,kind) do update set expected_hash=excluded.expected_hash,expected_title=excluded.expected_title,state='queued',attempts=0,available_at=now(),lease_until=null,lease_token=null,result=null,error_message=null,updated_at=now() where knowledge_source_tasks.state not in('queued','running');
  end if;
  update public.bookmarks set attributes=attributes||jsonb_build_object('capture_audit_version','1','capture_audit_state','queued') where id=b.id;affected:=affected+1;
 end loop;return affected;
end;$$;
revoke all on function public.enqueue_capture_audits(uuid) from public,anon,authenticated;
grant execute on function public.enqueue_capture_audits(uuid) to service_role;

create or replace function public.finish_capture_audit(work_id uuid,token uuid,material jsonb) returns text
language plpgsql security definer set search_path=public,pg_temp as $$
declare t public.knowledge_source_tasks;b public.bookmarks;outcome text;hash text;improvable boolean;begin
 select * into t from public.knowledge_source_tasks where id=work_id and kind='refresh' and state='running' and lease_token=token for update;if not found then return 'superseded';end if;
 select * into b from public.bookmarks where id=t.bookmark_id and user_id=t.user_id and source_hash is not distinct from t.expected_hash and deleted_at is null;if not found then return 'superseded';end if;
 outcome:=public.finish_source_refresh(work_id,token,material);
 hash:=encode(sha256(convert_to(coalesce(material->>'content',''),'UTF8')),'hex');
 improvable:=b.attributes->>'capture_level' is null or b.attributes->>'capture_level' in('metadata_only','homepage_metadata_only','video_metadata_only','limited','blocked') or (b.attributes->>'capture_level'='article' and (b.platform in('x','douyin','xiaohongshu') or material->>'completeness'='homepage'));
 if outcome='review_required' and improvable and b.user_edited_at is null and b.title_edited_at is null and b.tags_edited_at is null and coalesce(b.attributes->>'capture_origin','web')<>'browser' and material->'quality'->>'state'='usable' and not coalesce((material->>'truncated')::boolean,false) and length(material->>'content')>=length(b.content)*.65 then
  if internal.apply_source_version(b.user_id,b.id,b.source_hash,hash,material->>'title') then
   update public.knowledge_refresh_candidates set state='accepted',reviewed_at=now() where bookmark_id=b.id and base_hash=b.source_hash and source_hash=hash and state='pending';outcome:='updated';
   update public.knowledge_source_tasks set result='updated' where id=t.id;
  end if;
 end if;
 update public.bookmarks set attributes=attributes||jsonb_build_object('capture_quality',material->'quality','capture_audit_state',outcome,'capture_audited_at',now()) where id=b.id and user_id=b.user_id and (source_hash=b.source_hash or source_hash=hash);
 return outcome;
end;$$;
revoke all on function public.finish_capture_audit(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.finish_capture_audit(uuid,uuid,jsonb) to service_role;
