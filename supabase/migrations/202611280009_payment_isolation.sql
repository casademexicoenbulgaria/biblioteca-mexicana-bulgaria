
ALTER POLICY payment_backend_read
ON library.donations
USING (payment_environment = 'test');

ALTER POLICY payment_backend_update
ON library.donations
USING (payment_environment = 'test')
WITH CHECK (payment_environment = 'test');

ALTER POLICY payment_backend_read
ON library.payments
USING (environment = 'test');

ALTER POLICY payment_backend_update
ON library.payments
USING (environment = 'test')
WITH CHECK (environment = 'test');

ALTER POLICY payment_backend_read
ON library.payment_events
USING (environment = 'test');

ALTER POLICY payment_backend_update
ON library.payment_events
USING (environment = 'test')
WITH CHECK (environment = 'test');

ALTER POLICY payment_backend_read
ON library.donation_items
USING (
    EXISTS (
        SELECT 1
        FROM library.donations d
        WHERE d.id = donation_id
          AND d.payment_environment = 'test'
    )
);

ALTER POLICY payment_backend_insert
ON library.donation_items
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM library.donations d
        WHERE d.id = donation_id
          AND d.payment_environment = 'test'
          AND d.status = 'draft'
    )
);

ALTER POLICY payment_backend_certificate_read
ON library.certificates
USING (
    EXISTS (
        SELECT 1
        FROM library.donations d
        WHERE d.id = donation_id
          AND d.payment_environment = 'test'
    )
);

ALTER POLICY payment_backend_certificate_insert
ON library.certificates
WITH CHECK (
    status = 'pending'
    AND EXISTS (
        SELECT 1
        FROM library.donations d
        WHERE d.id = donation_id
          AND d.payment_environment = 'test'
          AND d.status = 'paid'
    )
);

ALTER POLICY payment_backend_job_insert
ON library.certificate_jobs
WITH CHECK (
    status = 'pending'
    AND job_type = 'generate_and_archive'
    AND EXISTS (
        SELECT 1
        FROM library.certificates c
        JOIN library.donations d
          ON d.id = c.donation_id
        WHERE c.id = certificate_id
          AND d.payment_environment = 'test'
          AND d.status = 'paid'
    )
);

ALTER POLICY payment_backend_event_insert
ON library.certificate_events
WITH CHECK (
    event_type = 'certificate_requested'
    AND EXISTS (
        SELECT 1
        FROM library.certificates c
        JOIN library.donations d
          ON d.id = c.donation_id
        WHERE c.id = certificate_id
          AND d.payment_environment = 'test'
          AND d.status = 'paid'
    )
);

REVOKE UPDATE (
    refunded_amount_minor,
    fee_minor
)
ON library.payments
FROM bmb_payment_backend;
