create or replace function cmb_cover_extractor.dispatch_sprint_acquisition_v1() returns bigint language plpgsql security invoker set search_path=pg_catalog as $$
declare q record; tok text; req bigint; cap integer;
begin
 if not pg_try_advisory_xact_lock(82715302) then return null; end if;
 if not exists(select 1 from cmb_cover_extractor.sprint_control where enabled and ends_at>now()) then return null; end if;
 if not exists(select 1 from cmb_cover_extractor.acquisition_control where enabled) then return null; end if;
 cap:=80;
 if (select count(*) from jsonb_array_elements(public.cmb_library_public_catalog()) x where x->>'cover_url' like 'https://aexqgdklehdueqnztsnu.supabase.co/storage/v1/object/public/library-covers-public/%')>=(select target from cmb_cover_extractor.sprint_control) then return null; end if;
 if exists(select 1 from cmb_cover_extractor.acquisition_attempts where result in ('credential_pending','provider_hold_401','provider_hold_402','provider_hold_403','provider_hold_429') and leased_at>now()-interval '24 hours') then return null; end if;
 if not exists(select 1 from library.cover_publication_authority_v1 where source_host='porrua.mx' and active) then return null; end if;
 update cmb_cover_extractor.acquisition_attempts set state='expired',token_hash=null,finished_at=now() where state in ('leased','running') and leased_at<now()-interval '4 minutes';
 if exists(select 1 from cmb_cover_extractor.acquisition_attempts where state in ('leased','running')) then return null; end if;
 if (select count(*) from cmb_cover_extractor.acquisition_attempts where leased_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')>=cap then return null; end if;
 with cat as materialized(select x from jsonb_array_elements(public.cmb_library_public_catalog()) x)
 select distinct q0.isbn,c.url as product_url,
 case when coalesce(cat.x->>'cover_url','') not like 'https://images.isbndb.com/covers/%'
 and coalesce(cat.x->>'cover_url','') not like 'https://aexqgdklehdueqnztsnu.supabase.co/storage/v1/object/public/library-covers-public/%' then 0 else 1 end as priority
 into q from cmb_cover_extractor.queue q0
 join cat on cat.x->>'isbn13'=q0.isbn
 cross join lateral jsonb_array_elements(coalesce(q0.result->'sources','[]'::jsonb)) s
 cross join lateral jsonb_array_elements_text(coalesce(s->'candidates','[]'::jsonb)) c(url)
 where coalesce(cat.x->>'cover_url','') not like 'https://images.isbndb.com/covers/%'
 and coalesce(cat.x->>'cover_url','') not like 'https://aexqgdklehdueqnztsnu.supabase.co/storage/v1/object/public/library-covers-public/%'
 and q0.state='done' and q0.porrua_rights and (s->>'retailer'='porrua' or s->>'source'='porrua')
 and c.url ~ '^https://porrua[.]mx/[a-z0-9-]+-[0-9]{13}[.]html$' and right(c.url,19)='-'||q0.isbn||'.html'
 and not exists(select 1 from cmb_cover_extractor.acquired_assets a where a.isbn=q0.isbn)
 and not exists(select 1 from cmb_cover_extractor.acquisition_attempts a where a.isbn=q0.isbn)
 order by priority,q0.isbn,c.url limit 1;
 if not found then return null; end if;
 tok=gen_random_uuid()::text||gen_random_uuid()::text;
 insert into cmb_cover_extractor.acquisition_attempts(isbn,product_url,state,token_hash) values(q.isbn,q.product_url,'leased',sha256(convert_to(tok,'UTF8')));
 select net.http_post(url:='https://aexqgdklehdueqnztsnu.supabase.co/functions/v1/cmb-cover-acquire-v1',headers:=jsonb_build_object('Content-Type','application/json'),body:=jsonb_build_object('token',tok),timeout_milliseconds:=80000) into req;
 update cmb_cover_extractor.acquisition_attempts set request_id=req where isbn=q.isbn;
 return req;
end $$;
revoke all on function cmb_cover_extractor.dispatch_sprint_acquisition_v1() from public,anon,authenticated,service_role;
