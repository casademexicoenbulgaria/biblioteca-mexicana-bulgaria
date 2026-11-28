
CREATE ROLE bmb_payment_backend
    NOLOGIN
    NOINHERIT
    NOSUPERUSER
    NOCREATEDB
    NOCREATEROLE
    NOREPLICATION
    NOBYPASSRLS;

GRANT USAGE ON SCHEMA library
TO bmb_payment_backend;

GRANT SELECT, INSERT
ON library.donors,
   library.donations,
   library.donation_items,
   library.payments,
   library.payment_events
TO bmb_payment_backend;

GRANT UPDATE (status, paid_at)
ON library.donations
TO bmb_payment_backend;

GRANT UPDATE (
    status,
    confirmed_at,
    refunded_amount_minor,
    fee_minor
)
ON library.payments
TO bmb_payment_backend;

GRANT UPDATE (
    processing_status,
    attempt_count,
    processed_at,
    last_error
)
ON library.payment_events
TO bmb_payment_backend;

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'donors',
        'donations',
        'donation_items',
        'payments',
        'payment_events'
    ]
    LOOP
        EXECUTE format(
            'CREATE POLICY payment_backend_read
             ON library.%I FOR SELECT
             TO bmb_payment_backend
             USING (true)', t
        );

        EXECUTE format(
            'CREATE POLICY payment_backend_insert
             ON library.%I FOR INSERT
             TO bmb_payment_backend
             WITH CHECK (true)', t
        );
    END LOOP;

    FOREACH t IN ARRAY ARRAY[
        'donations',
        'payments',
        'payment_events'
    ]
    LOOP
        EXECUTE format(
            'CREATE POLICY payment_backend_update
             ON library.%I FOR UPDATE
             TO bmb_payment_backend
             USING (true) WITH CHECK (true)', t
        );
    END LOOP;
END;
$$;

GRANT SELECT
ON library.catalog_offers
TO bmb_payment_backend;

CREATE POLICY payment_backend_offer_read
ON library.catalog_offers
FOR SELECT
TO bmb_payment_backend
USING (active);

GRANT SELECT, INSERT
ON library.certificates
TO bmb_payment_backend;

GRANT INSERT
ON library.certificate_jobs,
   library.certificate_events
TO bmb_payment_backend;

GRANT USAGE
ON SEQUENCE library.certificate_serial_seq
TO bmb_payment_backend;

CREATE POLICY payment_backend_certificate_read
ON library.certificates
FOR SELECT
TO bmb_payment_backend
USING (true);

CREATE POLICY payment_backend_certificate_insert
ON library.certificates
FOR INSERT
TO bmb_payment_backend
WITH CHECK (status = 'pending');

CREATE POLICY payment_backend_job_insert
ON library.certificate_jobs
FOR INSERT
TO bmb_payment_backend
WITH CHECK (
    status = 'pending'
    AND job_type = 'generate_and_archive'
);

CREATE POLICY payment_backend_event_insert
ON library.certificate_events
FOR INSERT
TO bmb_payment_backend
WITH CHECK (
    event_type = 'certificate_requested'
);
