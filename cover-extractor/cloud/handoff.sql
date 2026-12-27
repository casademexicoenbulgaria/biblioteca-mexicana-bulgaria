-- Upload reviewed JPEGs only; does not change catalog, edition or existing receipt.
create table cmb_cover_extractor.handoff_uploads (
 isbn text not null,
 sha256 text not null,
 token_hash bytea not null,
 expires_at timestamptz not null,
 path text not null,
 state text not null default 'pending' check(state in ('pending','verified','failed','published')),
 verified_at timestamptz,
 published_at timestamptz,
 primary key(isbn,sha256)
);
alter table cmb_cover_extractor.handoff_uploads enable row level security;
revoke all on cmb_cover_extractor.handoff_uploads from public,anon,authenticated;
grant select,update on cmb_cover_extractor.handoff_uploads to service_role;
create function public.cmb_cover_handoff_read_v1(p_token text) returns jsonb language sql security invoker set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(jsonb_build_object('isbn',a.isbn,'sha256',a.sha256,'path',h.path,'base64',replace(encode(a.image_bytes,'base64'),chr(10),''))),'[]'::jsonb)
 from cmb_cover_extractor.handoff_uploads h join cmb_cover_extractor.acquired_assets a on a.isbn=h.isbn and a.sha256=h.sha256
 where length(p_token)=72 and h.token_hash=sha256(convert_to(p_token,'UTF8')) and h.expires_at>now() and h.state='pending' and a.state='approved_for_handoff' and a.source='porrua.mx' and octet_length(a.image_bytes) between 1024 and 1000000
 and a.sha256=encode(sha256(a.image_bytes),'hex') and h.path='independent-v1/'||a.isbn||'-'||a.sha256||'.jpg';
$$;
revoke all on function public.cmb_cover_handoff_read_v1(text) from public,anon,authenticated;
grant execute on function public.cmb_cover_handoff_read_v1(text) to service_role;
create function public.cmb_cover_handoff_receipt_v1(p_token text,p_isbn text,p_sha text,p_ok boolean) returns boolean language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if length(p_token)<>72 then return false; end if;
 update cmb_cover_extractor.handoff_uploads set state=case when p_ok then 'verified' else 'failed' end,verified_at=case when p_ok then now() else null end
 where token_hash=sha256(convert_to(p_token,'UTF8')) and expires_at>now() and isbn=p_isbn and sha256=p_sha and state='pending';
 return found;
end $$;
revoke all on function public.cmb_cover_handoff_receipt_v1(text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.cmb_cover_handoff_receipt_v1(text,text,text,boolean) to service_role;
