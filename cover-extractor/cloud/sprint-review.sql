-- Technical review receipts; ambiguous/rejected files remain in staging.
create table cmb_cover_extractor.sprint_reviews (
 isbn text not null,sha256 text not null,token_hash bytea not null,expires_at timestamptz not null,
 result text, reviewed_at timestamptz,primary key(isbn,sha256)
);
alter table cmb_cover_extractor.sprint_reviews enable row level security;
revoke all on cmb_cover_extractor.sprint_reviews from public,anon,authenticated;
grant select,update on cmb_cover_extractor.sprint_reviews to service_role;
create function public.cmb_cover_sprint_review_claim_v1(p_token text) returns jsonb language sql security invoker set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(jsonb_build_object('isbn',a.isbn,'sha256',a.sha256,'width',a.width,'height',a.height,'base64',replace(encode(a.image_bytes,'base64'),chr(10),''))),'[]'::jsonb)
 from cmb_cover_extractor.sprint_reviews r join cmb_cover_extractor.acquired_assets a on a.isbn=r.isbn and a.sha256=r.sha256
 where length(p_token)=72 and r.token_hash=sha256(convert_to(p_token,'UTF8')) and r.expires_at>now() and r.result is null and a.state='staged_review' and a.source='porrua.mx' and octet_length(a.image_bytes) between 1024 and 1000000 and a.sha256=encode(sha256(a.image_bytes),'hex');
$$;
revoke all on function public.cmb_cover_sprint_review_claim_v1(text) from public,anon,authenticated;
grant execute on function public.cmb_cover_sprint_review_claim_v1(text) to service_role;
create function public.cmb_cover_sprint_review_finish_v1(p_token text,p_isbn text,p_sha text,p_result text) returns boolean language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if length(p_token)<>72 or p_result not in ('passed','size','jpeg_invalid','hash_mismatch','dimensions','low_visual_information','decode_error') then return false; end if;
 if p_result='passed' and exists(select 1 from cmb_cover_extractor.acquired_assets a where a.sha256=p_sha and a.isbn<>p_isbn) then p_result:='duplicate_other_isbn'; end if;
 update cmb_cover_extractor.sprint_reviews set result=p_result,reviewed_at=now() where isbn=p_isbn and sha256=p_sha and token_hash=sha256(convert_to(p_token,'UTF8')) and expires_at>now() and result is null;
 if not found then return false; end if;
 if p_result='passed' then
 update cmb_cover_extractor.acquired_assets a set state='approved_for_handoff' where a.isbn=p_isbn and a.sha256=p_sha and a.state='staged_review' and a.source='porrua.mx' and exists(select 1 from cmb_cover_extractor.acquisition_attempts t where t.isbn=a.isbn and t.result='staged' and t.state='done' and t.product_url=a.product_url) and a.product_url ~ '^https://porrua[.]mx/[a-zA-Z0-9%_-]+[.]html$' and position(a.isbn in a.product_url)>0 and a.image_url ~ '^https://porrua[.]mx/media/catalog/product/[a-zA-Z0-9/_.-]+[.]jpg$' and position(a.isbn in a.image_url)>0;
 if not found then update cmb_cover_extractor.sprint_reviews set result='evidence_mismatch' where isbn=p_isbn and sha256=p_sha;end if;
 end if;
 return true;
end $$;
revoke all on function public.cmb_cover_sprint_review_finish_v1(text,text,text,text) from public,anon,authenticated;
grant execute on function public.cmb_cover_sprint_review_finish_v1(text,text,text,text) to service_role;
create function cmb_cover_extractor.dispatch_sprint_review_v1() returns bigint language plpgsql security invoker set search_path=pg_catalog as $$
declare tok text;req bigint;n int;
begin
 if not pg_try_advisory_xact_lock(82715304) then return null;end if;
 if not exists(select 1 from cmb_cover_extractor.sprint_control where enabled and ends_at>now()) then return null;end if;
 if not exists(select 1 from library.cover_publication_authority_v1 where source_host='porrua.mx' and active) then return null;end if;
 if exists(select 1 from cmb_cover_extractor.sprint_reviews where result is null and expires_at>now()) then return null;end if;
 tok=gen_random_uuid()::text||gen_random_uuid()::text;
 insert into cmb_cover_extractor.sprint_reviews(isbn,sha256,token_hash,expires_at)
 select a.isbn,a.sha256,sha256(convert_to(tok,'UTF8')),now()+interval '3 minutes' from cmb_cover_extractor.acquired_assets a where a.state='staged_review' and a.source='porrua.mx' and exists(select 1 from cmb_cover_extractor.acquisition_attempts t where t.isbn=a.isbn and t.result='staged' and t.state='done' and t.product_url=a.product_url) and not exists(select 1 from cmb_cover_extractor.sprint_reviews r where r.isbn=a.isbn and r.sha256=a.sha256) order by a.acquired_at limit 8 on conflict do nothing;
 get diagnostics n=row_count;if n=0 then return null;end if;
 select net.http_post(url:='https://aexqgdklehdueqnztsnu.supabase.co/functions/v1/cmb-cover-sprint-review-v1',headers:=jsonb_build_object('Content-Type','application/json'),body:=jsonb_build_object('token',tok),timeout_milliseconds:=80000) into req;return req;
end $$;
revoke all on function cmb_cover_extractor.dispatch_sprint_review_v1() from public,anon,authenticated,service_role;
