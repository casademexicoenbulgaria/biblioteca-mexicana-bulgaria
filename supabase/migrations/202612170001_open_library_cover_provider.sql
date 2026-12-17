-- CMB-OL pilot: staged only; do not apply until worker and rights verification are tested.
-- No default authorization; ingestion remains disabled until verified.
BEGIN;
ALTER TABLE library.provider_bibliographic_records DROP CONSTRAINT provider_bibliographic_records_provider_check;
ALTER TABLE library.provider_bibliographic_records ADD CONSTRAINT provider_bibliographic_records_provider_check CHECK (provider IN ('isbndb','google_books','open_library'));
INSERT INTO library.provider_settings (provider,enabled,daily_limit,batch_size) VALUES ('open_library',false,100,1) ON CONFLICT (provider) DO NOTHING;
CREATE OR REPLACE FUNCTION public.cmb_library_public_catalog()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
SELECT coalesce(
    jsonb_agg(to_jsonb(t) ORDER BY t.title, t.isbn13),
    '[]'::jsonb
)
FROM (
    SELECT
        e.id AS edition_id,
        e.isbn13,
        w.title,
        (
            SELECT string_agg(
                DISTINCT a.display_name,
                ', ' ORDER BY a.display_name
            )
            FROM library.work_authors wa
            JOIN library.authors a
                ON a.id = wa.author_id
            WHERE wa.work_id = w.id
        ) AS author,
        p.name AS publisher,
        e.publication_year,
        e.page_count,
        'catalogue_candidate' AS collection_status,
        (
            SELECT r.metadata->>'cover_url'
            FROM library.provider_bibliographic_records r
            WHERE r.edition_id = e.id
            AND r.isbn13 = e.isbn13
            AND r.verification_status = 'matched'
            AND r.publication_allowed IS TRUE
            AND (
                r.retention_until IS NULL
                OR r.retention_until > now()
            )
            AND (
                (r.provider = 'isbndb' AND r.metadata->>'cover_url' ~ '^https://images[.]isbndb[.]com/covers/')
                OR (r.provider = 'open_library'
                    AND nullif(btrim(r.rights_basis), '') IS NOT NULL
                    AND (
                      r.metadata->>'cover_url' IN (
                        'https://covers.openlibrary.org/b/isbn/' || e.isbn13 || '-M.jpg?default=false',
                        'https://covers.openlibrary.org/b/isbn/' || e.isbn13 || '-L.jpg?default=false'
                      )
                      OR r.metadata->>'cover_url' ~ '^https://covers[.]openlibrary[.]org/b/(id/[1-9][0-9]*|olid/OL[0-9]+M)-[ML][.]jpg[?]default=false
            LIMIT 1
        ) AS cover_url,
        price.donation_amount_minor AS suggested_donation_eur_minor,
        price.reference_price_minor + 3000 AS suggested_donation_mxn_minor
    FROM library.editions e
    JOIN library.works w ON w.id = e.work_id
    LEFT JOIN library.publishers p
        ON p.id = e.publisher_id
    LEFT JOIN LATERAL (
        SELECT o.donation_amount_minor, o.reference_price_minor
        FROM library.catalog_offers o
        WHERE o.edition_id = e.id
          AND o.reference_currency = 'MXN'
          AND o.donation_currency = 'EUR'
          AND o.pricing_source LIKE '%aportacion logistica 30 MXN%'
          AND o.pricing_source LIKE '%22 MXN/EUR%'
          AND o.reference_price_minor > 0
          AND o.donation_amount_minor = ceil((o.reference_price_minor + 3000)::numeric / 22)
          AND o.donation_amount_minor BETWEEN 100 AND 1000000
          AND o.reference_price_minor + 3000 BETWEEN 2000 AND 20000000
          AND o.valid_from <= now()
          AND (o.valid_until IS NULL OR o.valid_until > now())
        ORDER BY o.valid_from DESC, o.id
        LIMIT 1
    ) price ON TRUE
    WHERE e.editorial_status = 'reviewed'
    AND w.editorial_status = 'reviewed'
    AND w.mexican_literature_eligible IS TRUE
    AND EXISTS (
        SELECT 1
        FROM library.edition_source_records esr
        JOIN library.metadata_sources ms
            ON ms.id = esr.source_id
        WHERE esr.edition_id = e.id
        AND ms.name = 'Porrúa — Catálogo editorial'
    )
    ORDER BY w.title, e.isbn13
    LIMIT 500
) t;
$function$

                    )
                )
            )
            ORDER BY CASE WHEN r.provider = 'isbndb' THEN 0 ELSE 1 END, r.retrieved_at DESC
            LIMIT 1
        ) AS cover_url,
        price.donation_amount_minor AS suggested_donation_eur_minor,
        price.reference_price_minor + 3000 AS suggested_donation_mxn_minor
    FROM library.editions e
    JOIN library.works w ON w.id = e.work_id
    LEFT JOIN library.publishers p
        ON p.id = e.publisher_id
    LEFT JOIN LATERAL (
        SELECT o.donation_amount_minor, o.reference_price_minor
        FROM library.catalog_offers o
        WHERE o.edition_id = e.id
          AND o.reference_currency = 'MXN'
          AND o.donation_currency = 'EUR'
          AND o.pricing_source LIKE '%aportacion logistica 30 MXN%'
          AND o.pricing_source LIKE '%22 MXN/EUR%'
          AND o.reference_price_minor > 0
          AND o.donation_amount_minor = ceil((o.reference_price_minor + 3000)::numeric / 22)
          AND o.donation_amount_minor BETWEEN 100 AND 1000000
          AND o.reference_price_minor + 3000 BETWEEN 2000 AND 20000000
          AND o.valid_from <= now()
          AND (o.valid_until IS NULL OR o.valid_until > now())
        ORDER BY o.valid_from DESC, o.id
        LIMIT 1
    ) price ON TRUE
    WHERE e.editorial_status = 'reviewed'
    AND w.editorial_status = 'reviewed'
    AND w.mexican_literature_eligible IS TRUE
    AND EXISTS (
        SELECT 1
        FROM library.edition_source_records esr
        JOIN library.metadata_sources ms
            ON ms.id = esr.source_id
        WHERE esr.edition_id = e.id
        AND ms.name = 'Porrúa — Catálogo editorial'
    )
    ORDER BY w.title, e.isbn13
    LIMIT 500
) t;
$function$

COMMIT;
