
ALTER TABLE library.donors
ADD COLUMN payment_environment text;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM library.donors) THEN
        RAISE EXCEPTION
            'Existing donors require environment classification';
    END IF;
END;
$$;

ALTER TABLE library.donors
ALTER COLUMN payment_environment SET NOT NULL;

ALTER TABLE library.donors
ADD CONSTRAINT donors_payment_environment_check
CHECK (payment_environment IN ('test', 'live'));

ALTER TABLE library.donors
ADD CONSTRAINT donors_environment_key
UNIQUE (id, payment_environment);

ALTER TABLE library.donations
ADD CONSTRAINT donations_donor_environment_fkey
FOREIGN KEY (donor_id, payment_environment)
REFERENCES library.donors (id, payment_environment);

ALTER POLICY payment_backend_read
ON library.donors
USING (payment_environment = 'test');

ALTER POLICY payment_backend_insert
ON library.donors
WITH CHECK (payment_environment = 'test');

CREATE UNIQUE INDEX payments_single_stripe_intent
ON library.payments (donation_id, environment)
WHERE provider = 'stripe'
  AND provider_payment_intent_id IS NOT NULL;
