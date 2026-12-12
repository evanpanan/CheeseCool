-- Completion receipts are scoped to the immutable snapshot, recipient and exact selection.
-- Existing imports are not rewritten or backfilled.
create table public.collection_share_import_receipts(
 share_id uuid not null references public.collection_shares(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 scope_hash text not null check(length(scope_hash)=32),
 completed_at timestamptz not null default now(),
 primary key(share_id,user_id,scope_hash)
);
create index collection_share_import_receipts_owner on public.collection_share_import_receipts(user_id);
alter table public.collection_share_import_receipts enable row level security;
revoke all on public.collection_share_import_receipts from public,anon,authenticated;
grant select on public.collection_share_import_receipts to authenticated;
grant all on public.collection_share_import_receipts to service_role;
create policy import_receipt_owner on public.collection_share_import_receipts for select to authenticated using((select auth.uid())=user_id);

create function public.collection_share_import_status(share_token text,recipient uuid,item_keys text[] default null) returns jsonb
language plpgsql security invoker set search_path=public,pg_temp as $$
declare s public.collection_shares; chosen jsonb; total integer; completed integer; first_missing integer; receipt boolean;
begin
 if recipient is null then raise exception 'invalid import';end if;
 select * into s from public.collection_shares where token=share_token and revoked_at is null for share;
 if not found then raise exception 'share unavailable';end if;
 perform pg_advisory_xact_lock(hashtextextended(s.id::text||recipient::text,0));
 if item_keys is not null then
  if cardinality(item_keys)<1 or cardinality(item_keys)>10000 or cardinality(item_keys)<>(select count(distinct k) from unnest(item_keys) k) or exists(select 1 from unnest(item_keys) k where k is null or not exists(select 1 from jsonb_array_elements(s.snapshot->'items') i where i->>'id'=k)) then raise exception 'invalid share subset';end if;
  select jsonb_agg(i order by array_position(item_keys,i->>'id')) into chosen from jsonb_array_elements(s.snapshot->'items') i where i->>'id'=any(item_keys);
 else chosen:=s.snapshot->'items';end if;
 total:=jsonb_array_length(chosen);
 select count(*) filter(where m.item_key is not null)::integer,coalesce(min(n) filter(where m.item_key is null)::integer-1,total)
 into completed,first_missing
 from jsonb_array_elements(chosen) with ordinality x(value,n)
 left join public.collection_share_imports m on m.share_id=s.id and m.user_id=recipient and m.item_key=x.value->>'id';
 select exists(select 1 from public.collection_share_import_receipts r where r.share_id=s.id and r.user_id=recipient and r.scope_hash=md5(coalesce(item_keys::text,'all'))) into receipt;
 return jsonb_build_object('next',first_missing,'completed',completed,'total',total,'done',receipt and completed=total,'readyToFinish',not receipt and completed=total);
end $$;
revoke all on function public.collection_share_import_status(text,uuid,text[]) from public,anon,authenticated;
grant execute on function public.collection_share_import_status(text,uuid,text[]) to service_role;

-- Reuse the canonical importer so ownership, existing edits, references and exact edges stay intact.
-- The receipt commits in the same transaction as the final items and relationship reconstruction.
create function public.import_collection_share_tracked(share_token text,recipient uuid,start_at integer default 0,item_keys text[] default null) returns jsonb
language plpgsql security invoker set search_path=public,pg_temp as $$
declare state jsonb; result jsonb;
begin
 state:=public.collection_share_import_status(share_token,recipient,item_keys);
 if start_at is null or start_at<0 or start_at>(state->>'next')::integer then raise exception 'import progress changed';end if;
 if item_keys is null then result:=public.import_collection_share(share_token,recipient,start_at);
 else result:=public.import_collection_share_subset(share_token,recipient,item_keys,start_at);end if;
 if (result->>'done')::boolean then
  insert into public.collection_share_import_receipts(share_id,user_id,scope_hash)
  select id,recipient,md5(coalesce(item_keys::text,'all')) from public.collection_shares where token=share_token and revoked_at is null
  on conflict do nothing;
 end if;
 return result||public.collection_share_import_status(share_token,recipient,item_keys);
end $$;
revoke all on function public.import_collection_share_tracked(text,uuid,integer,text[]) from public,anon,authenticated;
grant execute on function public.import_collection_share_tracked(text,uuid,integer,text[]) to service_role;
