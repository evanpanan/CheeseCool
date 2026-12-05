-- Additive scheduling state; leave original task mappings and retained text intact.
alter table public.video_transcriptions
 add column sync_state text not null default 'active' check(sync_state in('active','quarantined')),
 add column next_poll_at timestamptz not null default now(),
 add column last_poll_at timestamptz,
 add column poll_failures integer not null default 0 check(poll_failures>=0),
 add column last_poll_error text,
 add column poll_token uuid,
 add column poll_lease_until timestamptz;
create index video_transcriptions_poll_due on public.video_transcriptions(next_poll_at,last_poll_at,id)
 where finished_at is null and task_id is not null and sync_state='active';

create function public.claim_video_transcription_polls(batch_size integer default 10)
returns table(id uuid,user_id uuid,task_id text,poll_token uuid)
language sql security invoker set search_path=public,pg_temp as $$
 with due as (
  select v.id from public.video_transcriptions v
  where v.finished_at is null and v.task_id is not null and v.sync_state='active'
   and v.next_poll_at<=now() and (v.poll_lease_until is null or v.poll_lease_until<=now())
  order by v.next_poll_at,v.last_poll_at nulls first,v.id
  for update skip locked limit greatest(1,least(coalesce(batch_size,10),10))
 ) update public.video_transcriptions v set last_poll_at=now(),next_poll_at=now()+interval '5 minutes',
   poll_token=gen_random_uuid(),poll_lease_until=now()+interval '3 minutes'
 from due where v.id=due.id returning v.id,v.user_id,v.task_id,v.poll_token;
$$;

create function public.fail_video_transcription_poll(record_id uuid,owner_id uuid,lease uuid,error_code text,permanent boolean default false,retry_after_seconds integer default 0)
returns text language plpgsql security invoker set search_path=public,pg_temp as $$
declare v public.video_transcriptions;next_state text;begin
 select * into v from public.video_transcriptions where id=record_id and user_id=owner_id
  and poll_token=lease and finished_at is null for update;
 if not found then return null;end if;
 next_state:=case when permanent or v.poll_failures>=5 then 'quarantined' else 'active' end;
 update public.video_transcriptions set sync_state=next_state,poll_failures=v.poll_failures+1,
  last_poll_error=case when error_code ~ '^[A-Z0-9_]{1,64}$' then error_code else 'POLL_UNAVAILABLE' end,
  next_poll_at=now()+make_interval(secs=>greatest(least(3600,300*power(2,least(v.poll_failures,4)))::integer,greatest(0,least(coalesce(retry_after_seconds,0),86400)))),
  poll_token=null,poll_lease_until=null where id=v.id;
 -- Never change task_result/finished_at or launch a new upstream task on poll failure.
 return next_state;
end;$$;

create function public.save_video_transcription_result(record_id uuid,owner_id uuid,result jsonb,lease uuid default null)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
declare v public.video_transcriptions;previous jsonb;retained jsonb;keep_text boolean;terminal boolean;begin
 if jsonb_typeof(result) is distinct from 'object' or coalesce(result->>'status','') not in('queued','processing','completed','failed','cancelled')
  or jsonb_typeof(result->'text') is distinct from 'string' or length(result->>'text')>500000 then raise exception 'invalid transcription result';end if;
 select * into v from public.video_transcriptions where id=record_id and user_id=owner_id for update;
 if not found or v.finished_at is not null or (lease is not null and v.poll_token is distinct from lease) then return false;end if;
 previous:=coalesce(v.task_result,'{}'::jsonb);retained:=result;
 terminal:=result->>'status' in('completed','failed','cancelled');
 keep_text:=coalesce(length(previous->>'text'),0)>0 and
  (length(btrim(result->>'text'))=0 or (result->>'status'<>'completed' and
   (coalesce((result->>'processed_seconds')::numeric,0)<coalesce((previous->>'processed_seconds')::numeric,0)
    or length(result->>'text')<length(previous->>'text'))));
 if keep_text then retained:=retained||jsonb_build_object('text',previous->>'text','source',previous->>'source','language',previous->>'language',
  'coverage',case when terminal then 'partial' else coalesce(previous->>'coverage','unknown') end);end if;
 retained:=retained||jsonb_build_object('processed_seconds',greatest(coalesce((previous->>'processed_seconds')::numeric,0),coalesce((result->>'processed_seconds')::numeric,0)));
 -- JSON null is not SQL null; preserve a previously known duration explicitly.
 retained:=jsonb_set(retained,'{total_seconds}',coalesce(nullif(result->'total_seconds','null'::jsonb),previous->'total_seconds','null'::jsonb));
 update public.video_transcriptions set task_result=retained,finished_at=case when terminal then now() else null end,
  sync_state='active',poll_failures=0,last_poll_error=null,next_poll_at=now()+interval '5 minutes',poll_token=null,poll_lease_until=null where id=v.id;
 return true;
end;$$;

revoke all on function public.claim_video_transcription_polls(integer) from public,anon,authenticated;
revoke all on function public.fail_video_transcription_poll(uuid,uuid,uuid,text,boolean,integer) from public,anon,authenticated;
revoke all on function public.save_video_transcription_result(uuid,uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.claim_video_transcription_polls(integer) to service_role;
grant execute on function public.fail_video_transcription_poll(uuid,uuid,uuid,text,boolean,integer) to service_role;
grant execute on function public.save_video_transcription_result(uuid,uuid,jsonb,uuid) to service_role;
