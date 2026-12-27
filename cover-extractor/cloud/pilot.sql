-- New private pilot only. No existing jobs, tables, functions or policies modified.
begin;
create schema cmb_cover_extractor;
revoke all on schema cmb_cover_extractor from public, anon, authenticated;
grant usage on schema cmb_cover_extractor to service_role;
create table cmb_cover_extractor.queue(
 isbn text primary key check(isbn ~ '^[0-9]{13}$'), edition_id uuid not null,
 state text not null default 'pending' check(state in ('pending','leased','running','done','expired')),
 token_hash bytea, leased_at timestamptz, started_at timestamptz, finished_at timestamptz,
 porrua_rights boolean not null default false, request_id bigint, result jsonb
);
create table cmb_cover_extractor.source_pause(
 source text primary key, until_at timestamptz not null, reason text not null
);
alter table cmb_cover_extractor.queue enable row level security;
alter table cmb_cover_extractor.source_pause enable row level security;
revoke all on all tables in schema cmb_cover_extractor from public, anon, authenticated;
grant select,update on cmb_cover_extractor.queue to service_role;
grant select,insert,update on cmb_cover_extractor.source_pause to service_role;
-- Small fixed pilot: prioritize unique missing editions with no pre-existing external candidate.
insert into cmb_cover_extractor.queue(isbn,edition_id)
select distinct on(e.isbn13) e.isbn13,e.id from library.editions e join library.works w on w.id=e.work_id
where w.mexican_literature_eligible is true and e.isbn13 ~ '^(978|979)[0-9]{10}$'
and (select sum(substring(e.isbn13 from i for 1)::int * case when i%2=1 then 1 else 3 end) from generate_series(1,13) i)%10=0
and (e.cover_url is null or trim(e.cover_url)='')
and not exists(select 1 from library.external_cover_candidates c where c.isbn13=e.isbn13)
order by e.isbn13,e.id limit 12;

create function public.cmb_cover_extractor_claim_v1(p_token text)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare q cmb_cover_extractor.queue%rowtype;
begin
 if length(p_token)<>72 then return null; end if;
 update cmb_cover_extractor.queue set state='running',started_at=clock_timestamp()
 where token_hash=sha256(convert_to(p_token,'UTF8')) and state='leased' and leased_at>now()-interval '2 minutes'
 returning * into q;
 if not found then return null; end if;
 return jsonb_build_object('isbn',q.isbn,'porrua_rights',q.porrua_rights,'paused',
 coalesce((select jsonb_agg(source) from cmb_cover_extractor.source_pause where until_at>now()),'[]'::jsonb));
end $$;
revoke all on function public.cmb_cover_extractor_claim_v1(text) from public,anon,authenticated;
grant execute on function public.cmb_cover_extractor_claim_v1(text) to service_role;

create function public.cmb_cover_extractor_finish_v1(p_token text,p_result jsonb)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $$
declare x jsonb;
begin
 if length(p_token)<>72 or octet_length(p_result::text)>45000 then return false; end if;
 update cmb_cover_extractor.queue set state='done',finished_at=clock_timestamp(),result=p_result,token_hash=null
 where token_hash=sha256(convert_to(p_token,'UTF8')) and state='running' and started_at>now()-interval '3 minutes';
 if not found then return false; end if;
 for x in select value from jsonb_array_elements(coalesce(p_result->'sources','[]'::jsonb)) loop
  if x->>'state' in ('blocked','rate_limited','robots_denied') and length(x->>'source')<40 then
   insert into cmb_cover_extractor.source_pause values(x->>'source',now()+interval '24 hours',x->>'state')
    on conflict(source) do update set until_at=excluded.until_at,reason=excluded.reason;
  end if;
 end loop;
 return true;
end $$;
revoke all on function public.cmb_cover_extractor_finish_v1(text,jsonb) from public,anon,authenticated;
grant execute on function public.cmb_cover_extractor_finish_v1(text,jsonb) to service_role;

create function cmb_cover_extractor.dispatch_v1()
returns bigint language plpgsql security invoker set search_path=pg_catalog as $$
declare q cmb_cover_extractor.queue%rowtype; tok text; req bigint;
begin
 if not pg_try_advisory_xact_lock(82715301) then return null; end if;
 update cmb_cover_extractor.queue set state='expired',token_hash=null,finished_at=now()
 where state in ('leased','running') and leased_at<now()-interval '4 minutes';
 if exists(select 1 from cmb_cover_extractor.queue where state in ('leased','running')) then return null; end if;
 select * into q from cmb_cover_extractor.queue where state='pending' order by isbn limit 1 for update skip locked;
 if not found then return null; end if;
 tok=gen_random_uuid()::text||gen_random_uuid()::text;
 update cmb_cover_extractor.queue set state='leased',leased_at=clock_timestamp(),
 token_hash=sha256(convert_to(tok,'UTF8')),
 porrua_rights=exists(select 1 from library.cover_publication_authority_v1 where source_host='porrua.mx' and active)
 where isbn=q.isbn;
 select net.http_post(url:='https://aexqgdklehdueqnztsnu.supabase.co/functions/v1/cmb-cover-extractor-pilot-v1',
 headers:=jsonb_build_object('Content-Type','application/json'),body:=jsonb_build_object('token',tok),timeout_milliseconds:=45000) into req;
 update cmb_cover_extractor.queue set request_id=req where isbn=q.isbn;
 return req;
end $$;
revoke all on function cmb_cover_extractor.dispatch_v1() from public,anon,authenticated,service_role;
commit;
