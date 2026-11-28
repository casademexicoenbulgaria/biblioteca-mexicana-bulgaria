
CREATE ROLE bmb_certificate_backend
    NOLOGIN
    NOINHERIT
    NOSUPERUSER
    NOCREATEDB
    NOCREATEROLE
    NOREPLICATION
    NOBYPASSRLS;

GRANT USAGE ON SCHEMA library
TO bmb_certificate_backend;

GRANT SELECT
ON library.certificates,
   library.certificate_jobs,
   library.certificate_deliveries
TO bmb_certificate_backend;

GRANT UPDATE (
    status,
    storage_path,
    document_sha256,
    document_size_bytes,
    issued_at,
    archived_at
)
ON library.certificates
TO bmb_certificate_backend;

GRANT UPDATE (
    status,
    attempts,
    next_attempt_at,
    locked_at,
    lock_token,
    last_error,
    completed_at
)
ON library.certificate_jobs
TO bmb_certificate_backend;

GRANT UPDATE (
    status,
    provider_message_id,
    accepted_at,
    last_error
)
ON library.certificate_deliveries
TO bmb_certificate_backend;

GRANT INSERT
ON library.certificate_jobs,
   library.certificate_deliveries,
   library.certificate_events
TO bmb_certificate_backend;

GRANT SELECT (id, payment_environment, status)
ON library.donations
TO bmb_certificate_backend;

CREATE POLICY certificate_backend_donation_read
ON library.donations
FOR SELECT
TO bmb_certificate_backend
USING (payment_environment = 'test');

CREATE POLICY certificate_backend_read
ON library.certificates
FOR SELECT
TO bmb_certificate_backend
USING (
    EXISTS (
        SELECT 1
        FROM library.donations d
        WHERE d.id = donation_id
        AND d.payment_environment = 'test'
    )
);

CREATE POLICY certificate_backend_update
ON library.certificates
FOR UPDATE
TO bmb_certificate_backend
USING (
    EXISTS (
        SELECT 1
        FROM library.donations d
        WHERE d.id = donation_id
        AND d.payment_environment = 'test'
        AND d.status = 'paid'
    )
)
WITH CHECK (
    status IN ('generating', 'archived', 'failed')
    AND EXISTS (
        SELECT 1
        FROM library.donations d
        WHERE d.id = donation_id
        AND d.payment_environment = 'test'
        AND d.status = 'paid'
    )
);

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'certificate_jobs',
        'certificate_deliveries'
    ]
    LOOP
        EXECUTE format(
            'CREATE POLICY certificate_backend_access
             ON library.%I
             FOR ALL
             TO bmb_certificate_backend
             USING (
                 EXISTS (
                     SELECT 1
                     FROM library.certificates c
                     WHERE c.id = certificate_id
                 )
             )
             WITH CHECK (
                 EXISTS (
                     SELECT 1
                     FROM library.certificates c
                     WHERE c.id = certificate_id
                 )
             )', t
        );
    END LOOP;
END;
$$;

CREATE POLICY certificate_backend_event_insert
ON library.certificate_events
FOR INSERT
TO bmb_certificate_backend
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM library.certificates c
        WHERE c.id = certificate_id
    )
);
