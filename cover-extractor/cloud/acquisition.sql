-- Independent acquisition lane. Disabled by default; only the extractor schema is written.
create table cmb_cover_extractor.acquisition_control (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 daily_limit integer not null default 12 check(daily_limit between 1 and 30)
);
insert into cmb_cover_extractor.acquisition_control default values;
create table cmb_cover_extractor.acquisition_attempts (
 isbn text primary key references cmb_cover_extractor.queue(isbn),
 product_url text not null,
 state text not null check(state in ('leased','running','done','failed','expired')),
 token_hash bytea, leased_at timestamptz not null default now(),finished_at timestamptz,
 result text, request_id bigint
);
alter table cmb_cover_extractor.acquisition_control enable row level security;
alter table cmb_cover_extractor.acquisition_attempts enable row level security;
revoke all on cmb_cover_extractor.acquisition_control,cmb_cover_extractor.acquisition_attempts from public,anon,authenticated;
grant select,update on cmb_cover_extractor.acquisition_attempts to service_role;
create function cmb_cover_extractor.dispatch_acquisition_v1() returns bigint language plpgsql security invoker set search_path=pg_catalog as $$
declare q record; tok text; req bigint; cap integer;
begin
 if not pg_try_advisory_xact_lock(82715302) then return null; end if;
 select daily_limit into cap from cmb_cover_extractor.acquisition_control where enabled;
 if not found then return null; end if;
 if exists(select 1 from cmb_cover_extractor.acquisition_attempts where result in ('credential_pending','provider_hold_401','provider_hold_402','provider_hold_403','provider_hold_429') and leased_at>now()-interval '24 hours') then return null; end if;
 if not exists(select 1 from library.cover_publication_authority_v1 where source_host='porrua.mx' and active) then return null; end if;
 update cmb_cover_extractor.acquisition_attempts set state='expired',token_hash=null,finished_at=now() where state in ('leased','running') and leased_at<now()-interval '4 minutes';
 if exists(select 1 from cmb_cover_extractor.acquisition_attempts where state in ('leased','running')) then return null; end if;
 if (select count(*) from cmb_cover_extractor.acquisition_attempts where leased_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')>=cap then return null; end if;
 select distinct q0.isbn,c.url as product_url into q from cmb_cover_extractor.queue q0
 cross join lateral jsonb_array_elements(coalesce(q0.result->'sources','[]'::jsonb)) s
 cross join lateral jsonb_array_elements_text(coalesce(s->'candidates','[]'::jsonb)) c(url)
 where q0.state='done' and q0.porrua_rights and (s->>'retailer'='porrua' or s->>'source'='porrua')
 and c.url ~ '^https://porrua[.]mx/[a-z0-9-]+-[0-9]{13}[.]html$' and right(c.url,19)='-'||q0.isbn||'.html'
 and not exists(select 1 from cmb_cover_extractor.acquired_assets a where a.isbn=q0.isbn)
 and not exists(select 1 from cmb_cover_extractor.acquisition_attempts a where a.isbn=q0.isbn)
 order by q0.isbn,c.url limit 1;
 if not found then return null; end if;
 tok=gen_random_uuid()::text||gen_random_uuid()::text;
 insert into cmb_cover_extractor.acquisition_attempts(isbn,product_url,state,token_hash) values(q.isbn,q.product_url,'leased',sha256(convert_to(tok,'UTF8')));
 select net.http_post(url:='https://aexqgdklehdueqnztsnu.supabase.co/functions/v1/cmb-cover-acquire-v1',headers:=jsonb_build_object('Content-Type','application/json'),body:=jsonb_build_object('token',tok),timeout_milliseconds:=80000) into req;
 update cmb_cover_extractor.acquisition_attempts set request_id=req where isbn=q.isbn;
 return req;
end $$;
revoke all on function cmb_cover_extractor.dispatch_acquisition_v1() from public,anon,authenticated,service_role;
create function public.cmb_cover_acquire_claim_v1(p_token text) returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare q cmb_cover_extractor.acquisition_attempts%rowtype;
begin
 if length(p_token)<>72 then return null; end if;
 update cmb_cover_extractor.acquisition_attempts set state='running' where token_hash=sha256(convert_to(p_token,'UTF8')) and state='leased' and leased_at>now()-interval '2 minutes' returning * into q;
 if not found then return null; end if;
 return jsonb_build_object('isbn',q.isbn,'product_url',q.product_url);
end $$;
revoke all on function public.cmb_cover_acquire_claim_v1(text) from public,anon,authenticated;
grant execute on function public.cmb_cover_acquire_claim_v1(text) to service_role;
create function public.cmb_cover_acquire_finish_v1(p_token text,p_state text,p_image text default null,p_base64 text default null,p_width integer default null,p_height integer default null) returns boolean language plpgsql security invoker set search_path=pg_catalog as $$
declare q cmb_cover_extractor.acquisition_attempts%rowtype; b bytea;
begin
 if length(p_token)<>72 or p_state is null or length(p_state)>60 then return false; end if;
 select * into q from cmb_cover_extractor.acquisition_attempts where token_hash=sha256(convert_to(p_token,'UTF8')) and state='running' and leased_at>now()-interval '4 minutes' for update;
 if not found then return false; end if;
 if p_state='staged' then
 if p_image is null or p_image !~ '^https://porrua[.]mx/media/catalog/product/[a-zA-Z0-9/_-]+[.]jpg$' or position(q.isbn in p_image)=0 or p_base64 is null or length(p_base64)>1333336 or p_width not between 240 and 4000 or p_height not between 320 and 6000 or p_width::numeric/p_height not between .42 and .9 then return false; end if;
 if not exists(select 1 from cmb_cover_extractor.queue where isbn=q.isbn and porrua_rights) then return false; end if;
 b=decode(p_base64,'base64');
 if octet_length(b) not between 1024 and 1000000 or substring(b from 1 for 2)<>decode('ffd8','hex') or substring(b from octet_length(b)-1 for 2)<>decode('ffd9','hex') then return false; end if;
 insert into cmb_cover_extractor.acquired_assets(isbn,source,product_url,image_url,image_bytes,sha256,mime_type,width,height,acquisition_method)
 values(q.isbn,'porrua.mx',q.product_url,p_image,b,encode(sha256(b),'hex'),'image/jpeg',p_width,p_height,'firecrawl_automated_http_jpeg')
 on conflict(isbn,sha256) do nothing;
 end if;
 update cmb_cover_extractor.acquisition_attempts set state=case when p_state='staged' then 'done' else 'failed' end,result=p_state,finished_at=now(),token_hash=null where isbn=q.isbn;
 return true;
end $$;
revoke all on function public.cmb_cover_acquire_finish_v1(text,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.cmb_cover_acquire_finish_v1(text,text,text,text,integer,integer) to service_role;
