-- Copy approved files in batches, then publish only verified public bytes to existing catalog flow.
create function cmb_cover_extractor.dispatch_sprint_handoff_v1() returns bigint language plpgsql security invoker set search_path=pg_catalog as $$
declare tok text;req bigint;n int;
begin
 if not pg_try_advisory_xact_lock(82715305) then return null;end if;
 if not exists(select 1 from cmb_cover_extractor.sprint_control where enabled and ends_at>now()) then return null;end if;
 if not exists(select 1 from library.cover_publication_authority_v1 where source_host='porrua.mx' and active) then return null;end if;
 if exists(select 1 from cmb_cover_extractor.handoff_uploads where state='pending' and expires_at>now()) then return null;end if;
 tok=gen_random_uuid()::text||gen_random_uuid()::text;
 with cat as materialized(select x from jsonb_array_elements(public.cmb_library_public_catalog()) x)
 insert into cmb_cover_extractor.handoff_uploads(isbn,sha256,token_hash,expires_at,path)
 select a.isbn,a.sha256,sha256(convert_to(tok,'UTF8')),now()+interval '5 minutes','independent-v1/'||a.isbn||'-'||a.sha256||'.jpg'
 from cmb_cover_extractor.acquired_assets a join cmb_cover_extractor.queue q on q.isbn=a.isbn join cat on cat.x->>'edition_id'=q.edition_id::text and cat.x->>'isbn13'=a.isbn
 where a.state='approved_for_handoff' and a.source='porrua.mx' and coalesce(cat.x->>'cover_url','') not like 'https://aexqgdklehdueqnztsnu.supabase.co/storage/v1/object/public/library-covers-public/%'
 and not exists(select 1 from cmb_cover_extractor.handoff_uploads h where h.isbn=a.isbn and h.sha256=a.sha256)
 and not exists(select 1 from cmb_ai.presidential_overrides po where po.domain='library' and po.target_key=a.isbn and po.field_name='cover_url' and po.revoked_at is null)
 order by a.acquired_at limit 8 on conflict do nothing;
 get diagnostics n=row_count;if n=0 then return null;end if;
 select net.http_post(url:='https://aexqgdklehdueqnztsnu.supabase.co/functions/v1/cmb-cover-handoff-v1',headers:=jsonb_build_object('Content-Type','application/json'),body:=jsonb_build_object('token',tok),timeout_milliseconds:=100000) into req;return req;
end $$;
revoke all on function cmb_cover_extractor.dispatch_sprint_handoff_v1() from public,anon,authenticated,service_role;
create function cmb_cover_extractor.publish_sprint_verified_v1() returns integer language plpgsql security invoker set search_path=pg_catalog as $$
declare n int; remaining int; goal int;
begin
 if not pg_try_advisory_xact_lock(82715306) then return 0;end if;
 select target into goal from cmb_cover_extractor.sprint_control where enabled and ends_at>now();if not found then return 0;end if;
 select greatest(0,goal-count(*)) into remaining from jsonb_array_elements(public.cmb_library_public_catalog()) x where x->>'cover_url' like 'https://aexqgdklehdueqnztsnu.supabase.co/storage/v1/object/public/library-covers-public/%';
 if remaining=0 then return 0;end if;
 with cat as materialized(select x from jsonb_array_elements(public.cmb_library_public_catalog()) x),eligible as materialized(
 select a.isbn,a.sha256,a.product_url,a.image_url as original_image,h.path,q.edition_id,'https://aexqgdklehdueqnztsnu.supabase.co/storage/v1/object/public/library-covers-public/'||h.path public_url,pa.rights_evidence
 from cmb_cover_extractor.handoff_uploads h join cmb_cover_extractor.acquired_assets a on a.isbn=h.isbn and a.sha256=h.sha256
 join cmb_cover_extractor.sprint_reviews sr on sr.isbn=a.isbn and sr.sha256=a.sha256 and sr.result='passed'
 join cmb_cover_extractor.queue q on q.isbn=a.isbn join library.editions e on e.id=q.edition_id and e.isbn13=a.isbn join library.works w on w.id=e.work_id join library.publishers p on e.publisher_id=p.id
 join library.cover_publication_authority_v1 pa on pa.source_host=a.source and pa.active
 join storage.objects o on o.bucket_id='library-covers-public' and o.name=h.path
 join cat on cat.x->>'edition_id'=e.id::text and cat.x->>'isbn13'=a.isbn
 where h.state='verified' and a.state='approved_for_handoff' and a.source='porrua.mx' and e.editorial_status='reviewed' and w.editorial_status='reviewed' and w.mexican_literature_eligible is true and e.format_type='print' and lower(p.name) in ('editorial porrúa','editorial porrua','porrúa','porrua','editorial porrúa méxico','editorial porrua mexico')
 and a.product_url ~ '^https://porrua[.]mx/[a-zA-Z0-9%_-]+[.]html$' and position(a.isbn in a.product_url)>0
 and a.image_url ~ '^https://porrua[.]mx/media/catalog/product/[a-zA-Z0-9/_.-]+[.]jpg$' and position(a.isbn in a.image_url)>0
 and h.path='independent-v1/'||a.isbn||'-'||a.sha256||'.jpg' and a.sha256=encode(sha256(a.image_bytes),'hex')
 and not exists(select 1 from cmb_cover_extractor.acquired_assets dup where dup.sha256=a.sha256 and dup.isbn<>a.isbn)
 and coalesce(cat.x->>'cover_url','') not like 'https://aexqgdklehdueqnztsnu.supabase.co/storage/v1/object/public/library-covers-public/%'
 and not exists(select 1 from cmb_ai.presidential_overrides po where po.domain='library' and po.target_key=a.isbn and po.field_name='cover_url' and po.revoked_at is null)
 order by a.acquired_at limit least(8,remaining)
 ), cand as (
 insert into library.external_cover_candidates(edition_id,isbn13,source_label,source_url,image_url,rights_evidence,status,storage_path)
 select edition_id,isbn,'Porrúa — extractor independiente JPEG verificado',product_url,public_url,rights_evidence||' Archivo editorial validado por ISBN exacto, decodificación JPEG, control técnico de imagen, SHA-256 y descarga pública coincidente. Origen: '||original_image||' SHA-256: '||sha256,'approved',path
 from eligible on conflict(edition_id,source_label) do nothing returning isbn13,image_url
 ), overrides as (
 insert into cmb_ai.presidential_overrides(domain,target_key,field_name,approved_value,authorization_note)
 select 'library',isbn13,'cover_url',to_jsonb(image_url),'Instrucción expresa del presidente del 27-12-2026: alcanzar 77 portadas reales publicadas durante el sprint. Porrúa autorizado; ISBN exacto, revisión técnica automatizada y bytes públicos verificados. Se conservan las fuentes anteriores.'
 from cand returning target_key
 ), handed as (
 update cmb_cover_extractor.acquired_assets a set state='handed_off' from overrides p where a.isbn=p.target_key and a.state='approved_for_handoff' returning a.isbn,a.sha256
 )
 update cmb_cover_extractor.handoff_uploads h set state='published',published_at=now() from handed a where h.isbn=a.isbn and h.sha256=a.sha256;
 get diagnostics n=row_count;return n;
end $$;
revoke all on function cmb_cover_extractor.publish_sprint_verified_v1() from public,anon,authenticated,service_role;
create function cmb_cover_extractor.sprint_tick_v1() returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare result jsonb:='{}'::jsonb; goal int; current_own int;
begin
 if not pg_try_advisory_xact_lock(82715307) then return jsonb_build_object('status','busy');end if;
 select target into goal from cmb_cover_extractor.sprint_control where enabled and ends_at>now();if not found then
 update cmb_cover_extractor.sprint_control set enabled=false where enabled and ends_at<=now();begin perform cron.unschedule('cmb-cover-sprint-v1');exception when others then null;end;return jsonb_build_object('status','ended');end if;
 select count(*) into current_own from jsonb_array_elements(public.cmb_library_public_catalog()) x where x->>'cover_url' like 'https://aexqgdklehdueqnztsnu.supabase.co/storage/v1/object/public/library-covers-public/%';
 if current_own>=goal then update cmb_cover_extractor.sprint_control set enabled=false;begin perform cron.unschedule('cmb-cover-sprint-v1');exception when others then null;end;return jsonb_build_object('status','target_met','own',current_own);end if;
 -- Failures of one step must not roll back other lanes.
 begin result:=result||jsonb_build_object('published',cmb_cover_extractor.publish_sprint_verified_v1());exception when others then result:=result||jsonb_build_object('publish_error',sqlstate);end;
 begin result:=result||jsonb_build_object('upload_request',cmb_cover_extractor.dispatch_sprint_handoff_v1());exception when others then result:=result||jsonb_build_object('upload_error',sqlstate);end;
 begin result:=result||jsonb_build_object('review_request',cmb_cover_extractor.dispatch_sprint_review_v1());exception when others then result:=result||jsonb_build_object('review_error',sqlstate);end;
 begin result:=result||jsonb_build_object('search_request',cmb_cover_extractor.dispatch_sprint_search_v1());exception when others then result:=result||jsonb_build_object('search_error',sqlstate);end;
 begin result:=result||jsonb_build_object('acquisition_request',cmb_cover_extractor.dispatch_sprint_acquisition_v1());exception when others then result:=result||jsonb_build_object('acquisition_error',sqlstate);end;
 return result;
end $$;
revoke all on function cmb_cover_extractor.sprint_tick_v1() from public,anon,authenticated,service_role;
