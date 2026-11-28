
ALTER TABLE library.donations
ADD COLUMN payment_environment text;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM library.donations) THEN
        RAISE EXCEPTION
            'Existing donations require environment classification';
    END IF;
END;
$$;

ALTER TABLE library.donations
ALTER COLUMN payment_environment SET NOT NULL;

ALTER TABLE library.donations
ADD CONSTRAINT donations_payment_environment_check
CHECK (payment_environment IN ('test', 'live'));

ALTER TABLE library.donations
ADD CONSTRAINT donations_environment_currency_key
UNIQUE (id, currency, payment_environment);

ALTER TABLE library.payments
ADD CONSTRAINT payments_donation_environment_fkey
FOREIGN KEY (donation_id, currency, environment)
REFERENCES library.donations (
    id, currency, payment_environment
);

CREATE FUNCTION library.guard_donation_environment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
    IF NEW.payment_environment
       IS DISTINCT FROM OLD.payment_environment
    THEN
        RAISE EXCEPTION
            'Donation payment environment is immutable';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER donation_environment_immutable
BEFORE UPDATE ON library.donations
FOR EACH ROW
EXECUTE FUNCTION library.guard_donation_environment();

ALTER POLICY payment_backend_insert
ON library.donations
WITH CHECK (
    payment_environment = 'test'
    AND status = 'draft'
);

ALTER POLICY payment_backend_insert
ON library.payments
WITH CHECK (
    environment = 'test'
    AND status = 'pending'
    AND confirmed_at IS NULL
);

ALTER POLICY payment_backend_insert
ON library.payment_events
WITH CHECK (environment = 'test');
