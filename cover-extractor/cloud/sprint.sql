-- Temporary, independent sprint. No change to other engines or catalog logic.
create table cmb_cover_extractor.sprint_control (
 singleton boolean primary key default true check(singleton),
 ends_at timestamptz not null,
 target integer not null check(target between 1 and 200),
 enabled boolean not null default false
);
insert into cmb_cover_extractor.sprint_control(ends_at,target) values(now(),77);
create table cmb_cover_extractor.sprint_search (
 isbn text primary key references cmb_cover_extractor.queue(isbn),
 state text not null default 'pending' check(state in ('pending','leased','running','done','failed','expired')),
 token_hash bytea, leased_at timestamptz, finished_at timestamptz, result text
);
alter table cmb_cover_extractor.sprint_control enable row level security;
alter table cmb_cover_extractor.sprint_search enable row level security;
revoke all on cmb_cover_extractor.sprint_control,cmb_cover_extractor.sprint_search from public,anon,authenticated;
grant select,update on cmb_cover_extractor.sprint_search to service_role;
create function public.cmb_cover_sprint_search_claim_v1(p_token text) returns jsonb language sql security invoker set search_path=pg_catalog as $$
 with claimed as (update cmb_cover_extractor.sprint_search set state='running' where length(p_token)=72 and token_hash=sha256(convert_to(p_token,'UTF8')) and state='leased' and leased_at>now()-interval '2 minutes' returning isbn)
 select coalesce(jsonb_agg(isbn order by isbn),'[]'::jsonb) from claimed;
$$;
revoke all on function public.cmb_cover_sprint_search_claim_v1(text) from public,anon,authenticated;
grant execute on function public.cmb_cover_sprint_search_claim_v1(text) to service_role;
create function public.cmb_cover_sprint_search_finish_v1(p_token text,p_isbn text,p_state text,p_url text) returns boolean language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if length(p_token)<>72 or p_state is null or length(p_state)>40 then return false; end if;
 if p_state='candidate' and (p_url is null or p_url !~ '^https://porrua[.]mx/[a-z0-9-]+-[0-9]{13}[.]html$' or right(p_url,19)<>'-'||p_isbn||'.html') then return false; end if;
 update cmb_cover_extractor.sprint_search set state=case when p_state in ('candidate','ambiguous','no_match') then 'done' else 'failed' end,result=p_state,finished_at=now(),token_hash=null
 where isbn=p_isbn and token_hash=sha256(convert_to(p_token,'UTF8')) and state='running' and leased_at>now()-interval '3 minutes';
 if not found then return false; end if;
 update cmb_cover_extractor.queue set result=jsonb_build_object('isbn',p_isbn,'origin','sprint_porrua_index','publication',false,'sources',jsonb_build_array(jsonb_build_object('source','porrua','state',p_state,'candidates',case when p_state='candidate' then jsonb_build_array(p_url) else '[]'::jsonb end))),finished_at=now()
 where isbn=p_isbn and state='done' and result->>'origin'='sprint_porrua_pending';
 return found;
end $$;
revoke all on function public.cmb_cover_sprint_search_finish_v1(text,text,text,text) from public,anon,authenticated;
grant execute on function public.cmb_cover_sprint_search_finish_v1(text,text,text,text) to service_role;
create function cmb_cover_extractor.dispatch_sprint_search_v1() returns bigint language plpgsql security invoker set search_path=pg_catalog as $$
declare tok text; req bigint; n int;
begin
 if not pg_try_advisory_xact_lock(82715303) then return null; end if;
 if not exists(select 1 from cmb_cover_extractor.sprint_control where enabled and ends_at>now()) then return null; end if;
 if not exists(select 1 from library.cover_publication_authority_v1 where source_host='porrua.mx' and active) then return null; end if;
 if exists(select 1 from cmb_cover_extractor.sprint_search where result in ('credential_pending','provider_401','provider_403','provider_429','provider_402')) then return null; end if;
 update cmb_cover_extractor.sprint_search set state='expired',token_hash=null,finished_at=now() where state in ('leased','running') and leased_at<now()-interval '3 minutes';
 if exists(select 1 from cmb_cover_extractor.sprint_search where state in ('leased','running')) then return null; end if;
 tok=gen_random_uuid()::text||gen_random_uuid()::text;
 with pick as(select isbn from cmb_cover_extractor.sprint_search where state='pending' order by isbn limit 8 for update skip locked)
 update cmb_cover_extractor.sprint_search s set state='leased',token_hash=sha256(convert_to(tok,'UTF8')),leased_at=now() from pick where s.isbn=pick.isbn;
 get diagnostics n=row_count;
 if n=0 then return null; end if;
 select net.http_post(url:='https://aexqgdklehdueqnztsnu.supabase.co/functions/v1/cmb-cover-sprint-search-v1',headers:=jsonb_build_object('Content-Type','application/json'),body:=jsonb_build_object('token',tok),timeout_milliseconds:=80000) into req;
 return req;
end $$;
revoke all on function cmb_cover_extractor.dispatch_sprint_search_v1() from public,anon,authenticated,service_role;
