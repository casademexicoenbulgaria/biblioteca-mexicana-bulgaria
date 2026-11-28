CREATE ROLE bmb_live_checkout
    NOLOGIN NOINHERIT NOSUPERUSER
    NOCREATEDB NOCREATEROLE
    NOREPLICATION NOBYPASSRLS;

CREATE ROLE bmb_live_webhook
    NOLOGIN NOINHERIT NOSUPERUSER
    NOCREATEDB NOCREATEROLE
    NOREPLICATION NOBYPASSRLS;

CREATE ROLE bmb_live_certificate
    NOLOGIN NOINHERIT NOSUPERUSER
    NOCREATEDB NOCREATEROLE
    NOREPLICATION NOBYPASSRLS;

GRANT USAGE ON SCHEMA library
TO bmb_live_checkout,
   bmb_live_webhook,
   bmb_live_certificate;

GRANT SELECT, INSERT
ON library.donors,
   library.donations,
   library.donation_items,
   library.payments
TO bmb_live_checkout;

GRANT UPDATE (status)
ON library.donations
TO bmb_live_checkout;

CREATE POLICY live_checkout_donor_read
ON library.donors
FOR SELECT TO bmb_live_checkout
USING (payment_environment = 'live');

CREATE POLICY live_checkout_donor_insert
ON library.donors
FOR INSERT TO bmb_live_checkout
WITH CHECK (payment_environment = 'live');

CREATE POLICY live_checkout_donation_read
ON library.donations
FOR SELECT TO bmb_live_checkout
USING (payment_environment = 'live');

CREATE POLICY live_checkout_donation_insert
ON library.donations
FOR INSERT TO bmb_live_checkout
WITH CHECK (
    payment_environment = 'live'
    AND status = 'draft'
    AND paid_at IS NULL
);

CREATE POLICY live_checkout_donation_update
ON library.donations
FOR UPDATE TO bmb_live_checkout
USING (
    payment_environment = 'live'
    AND status IN ('draft','pending_payment')
)
WITH CHECK (
    payment_environment = 'live'
    AND status = 'pending_payment'
    AND paid_at IS NULL
);

CREATE POLICY live_checkout_items_read
ON library.donation_items
FOR SELECT TO bmb_live_checkout
USING (
    EXISTS (
        SELECT 1 FROM library.donations d
        WHERE d.id = donation_items.donation_id
        AND d.payment_environment = 'live'
    )
);

CREATE POLICY live_checkout_items_insert
ON library.donation_items
FOR INSERT TO bmb_live_checkout
WITH CHECK (
    EXISTS (
        SELECT 1 FROM library.donations d
        WHERE d.id = donation_items.donation_id
        AND d.payment_environment = 'live'
        AND d.status = 'draft'
    )
);

CREATE POLICY live_checkout_payment_read
ON library.payments
FOR SELECT TO bmb_live_checkout
USING (environment = 'live');

CREATE POLICY live_checkout_payment_insert
ON library.payments
FOR INSERT TO bmb_live_checkout
WITH CHECK (
    environment = 'live'
    AND status = 'pending'
    AND confirmed_at IS NULL
    AND refunded_amount_minor = 0
    AND fee_minor IS NULL
    AND EXISTS (
        SELECT 1 FROM library.donations d
        WHERE d.id = payments.donation_id
        AND d.payment_environment = 'live'
        AND d.status = 'pending_payment'
        AND d.amount_minor = payments.amount_minor
        AND d.currency = payments.currency
    )
);

GRANT SELECT
ON library.donations,
   library.donation_items,
   library.payments
TO bmb_live_webhook;

GRANT UPDATE (status, paid_at)
ON library.donations
TO bmb_live_webhook;

GRANT UPDATE (status, confirmed_at)
ON library.payments
TO bmb_live_webhook;

GRANT SELECT, INSERT
ON library.payment_events
TO bmb_live_webhook;

GRANT UPDATE (
    processing_status,
    attempt_count,
    processed_at,
    last_error
)
ON library.payment_events
TO bmb_live_webhook;

CREATE POLICY live_webhook_donation_read
ON library.donations
FOR SELECT TO bmb_live_webhook
USING (payment_environment = 'live');

CREATE POLICY live_webhook_donation_update
ON library.donations
FOR UPDATE TO bmb_live_webhook
USING (
    payment_environment = 'live'
    AND status = 'pending_payment'
)
WITH CHECK (
    payment_environment = 'live'
    AND status = 'paid'
    AND paid_at IS NOT NULL
);

CREATE POLICY live_webhook_items_read
ON library.donation_items
FOR SELECT TO bmb_live_webhook
USING (
    EXISTS (
        SELECT 1 FROM library.donations d
        WHERE d.id = donation_items.donation_id
        AND d.payment_environment = 'live'
    )
);

CREATE POLICY live_webhook_payment_read
ON library.payments
FOR SELECT TO bmb_live_webhook
USING (environment = 'live');

CREATE POLICY live_webhook_payment_update
ON library.payments
FOR UPDATE TO bmb_live_webhook
USING (
    environment = 'live'
    AND status = 'pending'
)
WITH CHECK (
    environment = 'live'
    AND status = 'succeeded'
    AND confirmed_at IS NOT NULL
);

CREATE POLICY live_webhook_events_read
ON library.payment_events
FOR SELECT TO bmb_live_webhook
USING (environment = 'live');

CREATE POLICY live_webhook_events_insert
ON library.payment_events
FOR INSERT TO bmb_live_webhook
WITH CHECK (
    environment = 'live'
    AND event_type = 'payment_intent.succeeded'
    AND processing_status = 'pending'
);

CREATE POLICY live_webhook_events_update
ON library.payment_events
FOR UPDATE TO bmb_live_webhook
USING (environment = 'live')
WITH CHECK (environment = 'live');


-- CERTIFICADOS LIVE

GRANT USAGE ON SCHEMA library
TO bmb_live_certificate;

GRANT SELECT
ON library.certificates,
   library.certificate_jobs,
   library.certificate_deliveries
TO bmb_live_certificate;

GRANT UPDATE (
    status,
    storage_path,
    document_sha256,
    document_size_bytes,
    issued_at,
    archived_at
)
ON library.certificates
TO bmb_live_certificate;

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
TO bmb_live_certificate;

GRANT UPDATE (
    status,
    provider_message_id,
    accepted_at,
    last_error
)
ON library.certificate_deliveries
TO bmb_live_certificate;

GRANT INSERT
ON library.certificate_jobs,
   library.certificate_deliveries,
   library.certificate_events
TO bmb_live_certificate;

GRANT SELECT (id, payment_environment, status)
ON library.donations
TO bmb_live_certificate;

CREATE POLICY live_certificate_donation_read
ON library.donations
FOR SELECT
TO bmb_live_certificate
USING (payment_environment = 'live');

CREATE POLICY live_certificate_read
ON library.certificates
FOR SELECT
TO bmb_live_certificate
USING (
    EXISTS (
        SELECT 1
        FROM library.donations d
        WHERE d.id = donation_id
        AND d.payment_environment = 'live'
    )
);

CREATE POLICY live_certificate_update
ON library.certificates
FOR UPDATE
TO bmb_live_certificate
USING (
    EXISTS (
        SELECT 1
        FROM library.donations d
        WHERE d.id = donation_id
        AND d.payment_environment = 'live'
        AND d.status = 'paid'
    )
)
WITH CHECK (
    status IN ('generating', 'archived', 'failed')
    AND EXISTS (
        SELECT 1
        FROM library.donations d
        WHERE d.id = donation_id
        AND d.payment_environment = 'live'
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
            'CREATE POLICY live_certificate_access
             ON library.%I
             FOR ALL
             TO bmb_live_certificate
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

CREATE POLICY live_certificate_event_insert
ON library.certificate_events
FOR INSERT
TO bmb_live_certificate
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM library.certificates c
        WHERE c.id = certificate_id
    )
);


GRANT SELECT, INSERT
ON library.certificate_documents
TO bmb_live_certificate;

CREATE POLICY live_document_read
ON library.certificate_documents
FOR SELECT TO bmb_live_certificate
USING (
    EXISTS (
        SELECT 1
        FROM library.certificates c
        WHERE c.id = certificate_documents.certificate_id
    )
);

CREATE POLICY live_document_insert
ON library.certificate_documents
FOR INSERT TO bmb_live_certificate
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM library.certificates c
        JOIN library.donations d
          ON d.id = c.donation_id
        WHERE c.id = certificate_documents.certificate_id
          AND c.status = 'generating'
          AND d.payment_environment = 'live'
          AND d.status = 'paid'
    )
);

GRANT SELECT, INSERT
ON library.certificates
TO bmb_live_webhook;

GRANT INSERT
ON library.certificate_jobs,
   library.certificate_events
TO bmb_live_webhook;

GRANT USAGE
ON SEQUENCE library.certificate_serial_seq
TO bmb_live_webhook;

CREATE POLICY live_webhook_certificate_read
ON library.certificates
FOR SELECT TO bmb_live_webhook
USING (
    EXISTS (
        SELECT 1 FROM library.donations d
        WHERE d.id = certificates.donation_id
          AND d.payment_environment = 'live'
    )
);

CREATE POLICY live_webhook_certificate_insert
ON library.certificates
FOR INSERT TO bmb_live_webhook
WITH CHECK (
    status = 'pending'
    AND EXISTS (
        SELECT 1 FROM library.donations d
        WHERE d.id = certificates.donation_id
          AND d.payment_environment = 'live'
          AND d.status = 'paid'
    )
);

CREATE POLICY live_webhook_job_insert
ON library.certificate_jobs
FOR INSERT TO bmb_live_webhook
WITH CHECK (
    status = 'pending'
    AND job_type = 'generate_and_archive'
    AND EXISTS (
        SELECT 1 FROM library.certificates c
        JOIN library.donations d
          ON d.id = c.donation_id
        WHERE c.id = certificate_jobs.certificate_id
          AND d.payment_environment = 'live'
          AND d.status = 'paid'
    )
);

CREATE POLICY live_webhook_event_insert
ON library.certificate_events
FOR INSERT TO bmb_live_webhook
WITH CHECK (
    event_type = 'certificate_requested'
    AND EXISTS (
        SELECT 1 FROM library.certificates c
        JOIN library.donations d
          ON d.id = c.donation_id
        WHERE c.id = certificate_events.certificate_id
          AND d.payment_environment = 'live'
          AND d.status = 'paid'
    )
);
