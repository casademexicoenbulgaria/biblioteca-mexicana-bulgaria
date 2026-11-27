BEGIN;

CREATE TABLE library.donors (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    full_name text NOT NULL
        CHECK (length(trim(full_name)) BETWEEN 1 AND 250),

    email text NOT NULL
        CHECK (
            length(email) BETWEEN 3 AND 254
            AND position('@' IN email) > 1
        ),

    country_code text
        CHECK (
            country_code IS NULL
            OR country_code ~ '^[A-Z]{2}$'
        ),

    donor_type text NOT NULL DEFAULT 'individual'
        CHECK (donor_type IN (
            'individual',
            'organization'
        )),

    preferred_language text NOT NULL DEFAULT 'es'
        CHECK (preferred_language IN ('es','bg','en')),

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX donors_email_idx
ON library.donors (lower(email));

CREATE TABLE library.donations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    donor_id uuid NOT NULL
        REFERENCES library.donors(id),

    donation_mode text NOT NULL
        CHECK (donation_mode IN (
            'specific_books',
            'random_book',
            'free_contribution'
        )),

    status text NOT NULL DEFAULT 'draft'
        CHECK (status IN (
            'draft',
            'pending_payment',
            'paid',
            'cancelled',
            'partially_refunded',
            'refunded',
            'disputed'
        )),

    amount_minor bigint NOT NULL
        CHECK (amount_minor BETWEEN 1 AND 99999999),

    currency text NOT NULL DEFAULT 'EUR'
        CHECK (currency = 'EUR'),

    donor_name_snapshot text NOT NULL
        CHECK (length(trim(donor_name_snapshot)) > 0),

    donor_email_snapshot text NOT NULL
        CHECK (position('@' IN donor_email_snapshot) > 1),

    certificate_language text NOT NULL DEFAULT 'es'
        CHECK (certificate_language IN ('es','bg','en')),

    public_recognition boolean NOT NULL DEFAULT false,

    recognition_name text,

    recognition_consent_at timestamptz,

    dedication text
        CHECK (
            dedication IS NULL
            OR length(dedication) <= 1000
        ),

    terms_version text NOT NULL
        CHECK (length(trim(terms_version)) > 0),

    terms_accepted_at timestamptz NOT NULL,

    paid_at timestamptz,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE (id, currency),

    CHECK (
        NOT public_recognition
        OR recognition_consent_at IS NOT NULL
    ),

    CHECK (
        NOT public_recognition
        OR (
            recognition_name IS NOT NULL
            AND length(trim(recognition_name)) > 0
        )
    ),

    CHECK (
        status NOT IN (
            'paid',
            'partially_refunded',
            'refunded',
            'disputed'
        )
        OR paid_at IS NOT NULL
    )
);

CREATE TABLE library.donation_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    donation_id uuid NOT NULL,

    item_type text NOT NULL
        CHECK (item_type IN (
            'specific_book',
            'random_book',
            'free_contribution'
        )),

    edition_id uuid
        REFERENCES library.editions(id),

    catalog_offer_id uuid
        REFERENCES library.catalog_offers(id),

    title_snapshot text NOT NULL
        CHECK (length(trim(title_snapshot)) > 0),

    author_snapshot text,

    isbn_snapshot text,

    quantity integer NOT NULL DEFAULT 1
        CHECK (quantity BETWEEN 1 AND 1000),

    unit_amount_minor bigint NOT NULL
        CHECK (
            unit_amount_minor BETWEEN 1 AND 99999999
        ),

    total_amount_minor bigint
        GENERATED ALWAYS AS (
            quantity * unit_amount_minor
        ) STORED,

    currency text NOT NULL DEFAULT 'EUR'
        CHECK (currency = 'EUR'),

    created_at timestamptz NOT NULL DEFAULT now(),

    FOREIGN KEY (donation_id, currency)
        REFERENCES library.donations(id, currency),

    CHECK (
        item_type NOT IN ('specific_book','random_book')
        OR (
            edition_id IS NOT NULL
            AND catalog_offer_id IS NOT NULL
        )
    ),

    CHECK (
        item_type <> 'free_contribution'
        OR (
            edition_id IS NULL
            AND catalog_offer_id IS NULL
            AND quantity = 1
        )
    )
);

CREATE TABLE library.payments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    donation_id uuid NOT NULL,

    provider text NOT NULL DEFAULT 'stripe'
        CHECK (provider = 'stripe'),

    environment text NOT NULL
        CHECK (environment IN ('test','live')),

    provider_session_id text NOT NULL,

    provider_payment_intent_id text,

    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending',
            'succeeded',
            'failed',
            'cancelled',
            'partially_refunded',
            'refunded',
            'disputed'
        )),

    amount_minor bigint NOT NULL
        CHECK (amount_minor BETWEEN 1 AND 99999999),

    currency text NOT NULL DEFAULT 'EUR'
        CHECK (currency = 'EUR'),

    refunded_amount_minor bigint NOT NULL DEFAULT 0
        CHECK (refunded_amount_minor >= 0),

    fee_minor bigint
        CHECK (fee_minor >= 0),

    confirmed_at timestamptz,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    FOREIGN KEY (donation_id, currency)
        REFERENCES library.donations(id, currency),

    UNIQUE (
        provider,
        environment,
        provider_session_id
    ),

    UNIQUE (
        provider,
        environment,
        provider_payment_intent_id
    ),

    CHECK (refunded_amount_minor <= amount_minor),

    CHECK (
        status NOT IN (
            'succeeded',
            'partially_refunded',
            'refunded',
            'disputed'
        )
        OR (
            confirmed_at IS NOT NULL
            AND provider_payment_intent_id IS NOT NULL
        )
    ),

    CHECK (
        status <> 'refunded'
        OR refunded_amount_minor = amount_minor
    ),

    CHECK (
        status <> 'partially_refunded'
        OR (
            refunded_amount_minor > 0
            AND refunded_amount_minor < amount_minor
        )
    )
);

CREATE UNIQUE INDEX one_confirmed_payment_per_donation
ON library.payments (donation_id)
WHERE confirmed_at IS NOT NULL;

CREATE TABLE library.payment_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    provider text NOT NULL DEFAULT 'stripe'
        CHECK (provider = 'stripe'),

    environment text NOT NULL
        CHECK (environment IN ('test','live')),

    provider_event_id text NOT NULL,

    event_type text NOT NULL,

    provider_object_id text,

    processing_status text NOT NULL DEFAULT 'pending'
        CHECK (processing_status IN (
            'pending',
            'processing',
            'processed',
            'ignored',
            'failed'
        )),

    payload_sha256 text NOT NULL
        CHECK (payload_sha256 ~ '^[a-f0-9]{64}$'),

    attempt_count integer NOT NULL DEFAULT 0
        CHECK (attempt_count >= 0),

    signature_verified_at timestamptz NOT NULL,

    received_at timestamptz NOT NULL DEFAULT now(),

    processed_at timestamptz,

    last_error text,

    UNIQUE (
        provider,
        environment,
        provider_event_id
    )
);

CREATE INDEX donations_donor_idx
ON library.donations (donor_id);

CREATE INDEX donations_status_idx
ON library.donations (status);

CREATE INDEX donation_items_donation_idx
ON library.donation_items (donation_id);

CREATE INDEX payments_donation_idx
ON library.payments (donation_id);

CREATE INDEX payment_events_pending_idx
ON library.payment_events (received_at)
WHERE processing_status IN ('pending','failed');

CREATE FUNCTION library.guard_donation_item()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
    v_status text;
    v_mode text;
    v_offer_edition uuid;
    v_offer_amount bigint;
    v_donation_id uuid;
BEGIN

    IF TG_OP = 'UPDATE' THEN
        IF NEW.donation_id IS DISTINCT FROM OLD.donation_id
        THEN
            RAISE EXCEPTION
                'Cannot move donation item';
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        v_donation_id := OLD.donation_id;
    ELSE
        v_donation_id := NEW.donation_id;
    END IF;

    SELECT status, donation_mode
    INTO v_status, v_mode
    FROM library.donations
    WHERE id = v_donation_id
    FOR UPDATE;

    IF NOT FOUND OR v_status <> 'draft' THEN
        RAISE EXCEPTION
            'Donation items are locked';
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    IF (v_mode = 'specific_books'
        AND NEW.item_type <> 'specific_book')
        OR (v_mode = 'random_book'
        AND NEW.item_type <> 'random_book')
        OR (v_mode = 'free_contribution'
        AND NEW.item_type <> 'free_contribution')
    THEN
        RAISE EXCEPTION
            'Donation mode mismatch';
    END IF;

    IF NEW.item_type IN ('specific_book','random_book')
    THEN
        SELECT edition_id, donation_amount_minor
        INTO v_offer_edition, v_offer_amount
        FROM library.catalog_offers
        WHERE id = NEW.catalog_offer_id
            AND active
            AND valid_from <= now()
            AND (
                valid_until IS NULL
                OR valid_until > now()
            )
            AND (
                NEW.item_type <> 'random_book'
                OR available_for_random
            );

        IF NOT FOUND
            OR v_offer_edition <> NEW.edition_id
            OR v_offer_amount <> NEW.unit_amount_minor
        THEN
            RAISE EXCEPTION
                'Invalid catalog offer';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER guard_donation_item
BEFORE INSERT OR UPDATE OR DELETE
ON library.donation_items
FOR EACH ROW
EXECUTE FUNCTION library.guard_donation_item();

CREATE FUNCTION library.guard_donation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
    v_total numeric;
    v_items bigint;
    v_quantity bigint;
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status <> 'draft' THEN
            RAISE EXCEPTION
                'New donation must begin as draft';
        END IF;

        RETURN NEW;
    END IF;

    IF OLD.status <> 'draft'
        AND (
            ROW(
                NEW.donor_id,
                NEW.donation_mode,
                NEW.amount_minor,
                NEW.currency,
                NEW.donor_name_snapshot,
                NEW.donor_email_snapshot,
                NEW.certificate_language,
                NEW.terms_version,
                NEW.terms_accepted_at
            )
            IS DISTINCT FROM
            ROW(
                OLD.donor_id,
                OLD.donation_mode,
                OLD.amount_minor,
                OLD.currency,
                OLD.donor_name_snapshot,
                OLD.donor_email_snapshot,
                OLD.certificate_language,
                OLD.terms_version,
                OLD.terms_accepted_at
            )
        )
    THEN
        RAISE EXCEPTION
            'Historical donation data is locked';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN

        IF NOT (
            (OLD.status = 'draft'
                AND NEW.status IN (
                    'pending_payment','cancelled'
                ))
            OR (OLD.status = 'pending_payment'
                AND NEW.status IN ('paid','cancelled'))
            OR (OLD.status = 'paid'
                AND NEW.status IN (
                    'partially_refunded',
                    'refunded',
                    'disputed'
                ))
            OR (OLD.status = 'partially_refunded'
                AND NEW.status IN (
                    'refunded','disputed'
                ))
            OR (OLD.status = 'disputed'
                AND NEW.status IN (
                    'paid',
                    'partially_refunded',
                    'refunded'
                ))
        ) THEN
            RAISE EXCEPTION
                'Invalid donation status transition';
        END IF;

        IF NEW.status = 'pending_payment' THEN

            SELECT
                coalesce(sum(total_amount_minor),0),
                count(*),
                coalesce(sum(quantity),0)
            INTO v_total, v_items, v_quantity
            FROM library.donation_items
            WHERE donation_id = NEW.id;

            IF v_items = 0
                OR v_total <> NEW.amount_minor
            THEN
                RAISE EXCEPTION
                    'Donation amount mismatch';
            END IF;

            IF NEW.donation_mode IN (
                'random_book','free_contribution'
            ) AND (
                v_items <> 1 OR v_quantity <> 1
            ) THEN
                RAISE EXCEPTION
                    'Invalid donation item count';
            END IF;
        END IF;

        IF NEW.status = 'paid' THEN
            IF NOT EXISTS (
                SELECT 1
                FROM library.payments
                WHERE donation_id = NEW.id
                    AND status = 'succeeded'
                    AND amount_minor = NEW.amount_minor
                    AND currency = NEW.currency
                    AND confirmed_at IS NOT NULL
            ) THEN
                RAISE EXCEPTION
                    'Confirmed payment required';
            END IF;
        END IF;

    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER guard_donation
BEFORE INSERT OR UPDATE
ON library.donations
FOR EACH ROW
EXECUTE FUNCTION library.guard_donation();

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'donors',
        'donations',
        'payments'
    ]
    LOOP
        EXECUTE format(
            'CREATE TRIGGER set_updated_at
             BEFORE UPDATE ON library.%I
             FOR EACH ROW
             EXECUTE FUNCTION library.set_updated_at()',
            t
        );
    END LOOP;

    FOREACH t IN ARRAY ARRAY[
        'donors',
        'donations',
        'donation_items',
        'payments',
        'payment_events'
    ]
    LOOP
        EXECUTE format(
            'ALTER TABLE library.%I
             ENABLE ROW LEVEL SECURITY', t
        );

        EXECUTE format(
            'ALTER TABLE library.%I
             FORCE ROW LEVEL SECURITY', t
        );

        EXECUTE format(
            'REVOKE ALL ON library.%I
             FROM PUBLIC, anon, authenticated', t
        );
    END LOOP;
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA library
FROM PUBLIC, anon, authenticated;

COMMIT;
