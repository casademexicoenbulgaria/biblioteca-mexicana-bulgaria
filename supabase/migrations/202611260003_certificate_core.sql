BEGIN;

CREATE SEQUENCE library.certificate_serial_seq
    AS bigint
    START WITH 1
    INCREMENT BY 1
    NO CYCLE;

CREATE TABLE library.certificates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    donation_id uuid NOT NULL
        REFERENCES library.donations(id),

    version integer NOT NULL DEFAULT 1
        CHECK (version > 0),

    folio text NOT NULL UNIQUE,

    verification_token uuid NOT NULL UNIQUE
        DEFAULT gen_random_uuid(),

    beneficiary_name text NOT NULL,

    beneficiary_email text NOT NULL,

    language text NOT NULL
        CHECK (language IN ('es','bg','en')),

    amount_minor bigint NOT NULL
        CHECK (amount_minor > 0),

    currency text NOT NULL
        CHECK (currency = 'EUR'),

    donation_paid_at timestamptz NOT NULL,

    concept_snapshot jsonb NOT NULL
        CHECK (
            jsonb_typeof(concept_snapshot) = 'array'
            AND jsonb_array_length(concept_snapshot) > 0
        ),

    template_version text NOT NULL DEFAULT 'v1',

    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending',
            'generating',
            'archived',
            'failed',
            'revoked',
            'superseded'
        )),

    storage_bucket text NOT NULL
        DEFAULT 'certificates-private',

    storage_path text UNIQUE,

    document_sha256 text
        CHECK (
            document_sha256 IS NULL
            OR document_sha256 ~ '^[a-f0-9]{64}$'
        ),

    document_size_bytes bigint
        CHECK (document_size_bytes > 0),

    issued_at timestamptz,

    archived_at timestamptz,

    invalidated_at timestamptz,

    invalidation_reason text,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE (donation_id, version),

    CHECK (
        status NOT IN (
            'archived','revoked','superseded'
        )
        OR (
            storage_path IS NOT NULL
            AND document_sha256 IS NOT NULL
            AND document_size_bytes IS NOT NULL
            AND issued_at IS NOT NULL
            AND archived_at IS NOT NULL
        )
    ),

    CHECK (
        status NOT IN ('revoked','superseded')
        OR (
            invalidated_at IS NOT NULL
            AND invalidation_reason IS NOT NULL
            AND length(trim(invalidation_reason)) > 0
        )
    ),

    CHECK (
        storage_bucket = 'certificates-private'
    )
);

CREATE UNIQUE INDEX one_active_certificate
ON library.certificates (donation_id)
WHERE status NOT IN ('revoked','superseded');

CREATE TABLE library.certificate_jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    certificate_id uuid NOT NULL
        REFERENCES library.certificates(id),

    job_type text NOT NULL
        CHECK (job_type IN (
            'generate_and_archive',
            'send_email'
        )),

    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending',
            'processing',
            'completed',
            'failed',
            'dead_letter'
        )),

    attempts integer NOT NULL DEFAULT 0
        CHECK (attempts >= 0),

    max_attempts integer NOT NULL DEFAULT 10
        CHECK (max_attempts > 0),

    next_attempt_at timestamptz NOT NULL DEFAULT now(),

    locked_at timestamptz,

    lock_token uuid,

    last_error text,

    completed_at timestamptz,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE (certificate_id, job_type),

    CHECK (
        status <> 'processing'
        OR (
            locked_at IS NOT NULL
            AND lock_token IS NOT NULL
        )
    ),

    CHECK (
        status <> 'completed'
        OR completed_at IS NOT NULL
    )
);

CREATE TABLE library.certificate_deliveries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    certificate_id uuid NOT NULL
        REFERENCES library.certificates(id),

    recipient_email text NOT NULL,

    delivery_type text NOT NULL DEFAULT 'automatic'
        CHECK (delivery_type IN (
            'automatic',
            'manual_resend'
        )),

    provider text NOT NULL DEFAULT 'resend',

    provider_message_id text,

    idempotency_key uuid NOT NULL UNIQUE
        DEFAULT gen_random_uuid(),

    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending',
            'sending',
            'accepted',
            'delivered',
            'bounced',
            'failed'
        )),

    accepted_at timestamptz,

    delivered_at timestamptz,

    last_error text,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE (provider, provider_message_id),

    CHECK (
        status NOT IN ('accepted','delivered')
        OR (
            provider_message_id IS NOT NULL
            AND accepted_at IS NOT NULL
        )
    ),

    CHECK (
        status <> 'delivered'
        OR delivered_at IS NOT NULL
    )
);

CREATE UNIQUE INDEX one_automatic_delivery
ON library.certificate_deliveries (certificate_id)
WHERE delivery_type = 'automatic';

CREATE TABLE library.certificate_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    certificate_id uuid NOT NULL
        REFERENCES library.certificates(id),

    event_type text NOT NULL
        CHECK (length(trim(event_type)) > 0),

    event_details jsonb NOT NULL DEFAULT '{}',

    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX certificate_jobs_queue_idx
ON library.certificate_jobs (next_attempt_at)
WHERE status IN ('pending','failed');

CREATE INDEX certificate_events_document_idx
ON library.certificate_events
    (certificate_id, created_at);

CREATE FUNCTION library.enqueue_certificate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
    v_certificate uuid;
    v_concepts jsonb;
    v_serial bigint;
    v_folio text;
BEGIN
    IF NEW.status <> 'paid'
        OR OLD.status = 'paid'
    THEN
        RETURN NEW;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM library.certificates
        WHERE donation_id = NEW.id
    ) THEN
        RETURN NEW;
    END IF;

    SELECT jsonb_agg(
        jsonb_build_object(
            'item_type', item_type,
            'title', title_snapshot,
            'author', author_snapshot,
            'isbn', isbn_snapshot,
            'quantity', quantity,
            'unit_amount_minor', unit_amount_minor,
            'total_amount_minor', total_amount_minor,
            'currency', currency
        )
        ORDER BY created_at, id
    )
    INTO v_concepts
    FROM library.donation_items
    WHERE donation_id = NEW.id;

    IF v_concepts IS NULL THEN
        RAISE EXCEPTION
            'Certificate requires donation concepts';
    END IF;

    v_serial := nextval(
        'library.certificate_serial_seq'::regclass
    );

    v_folio :=
        'BMB-' ||
        to_char(
            NEW.paid_at AT TIME ZONE 'Europe/Sofia',
            'YYYY'
        ) ||
        '-' ||
        lpad(
            v_serial::text,
            greatest(6, length(v_serial::text)),
            '0'
        );

    INSERT INTO library.certificates (
        donation_id,
        folio,
        beneficiary_name,
        beneficiary_email,
        language,
        amount_minor,
        currency,
        donation_paid_at,
        concept_snapshot
    )
    VALUES (
        NEW.id,
        v_folio,
        NEW.donor_name_snapshot,
        NEW.donor_email_snapshot,
        NEW.certificate_language,
        NEW.amount_minor,
        NEW.currency,
        NEW.paid_at,
        v_concepts
    )
    RETURNING id INTO v_certificate;

    INSERT INTO library.certificate_jobs (
        certificate_id,
        job_type
    )
    VALUES (
        v_certificate,
        'generate_and_archive'
    );

    INSERT INTO library.certificate_events (
        certificate_id,
        event_type
    )
    VALUES (
        v_certificate,
        'certificate_requested'
    );

    RETURN NEW;
END;
$$;

CREATE TRIGGER enqueue_certificate
AFTER UPDATE OF status
ON library.donations
FOR EACH ROW
EXECUTE FUNCTION library.enqueue_certificate();

CREATE FUNCTION library.guard_certificate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION
            'Certificate deletion prohibited';
    END IF;

    IF ROW(
        NEW.id,
        NEW.donation_id,
        NEW.version,
        NEW.folio,
        NEW.verification_token,
        NEW.beneficiary_name,
        NEW.beneficiary_email,
        NEW.language,
        NEW.amount_minor,
        NEW.currency,
        NEW.donation_paid_at,
        NEW.concept_snapshot,
        NEW.template_version,
        NEW.storage_bucket,
        NEW.created_at
    )
    IS DISTINCT FROM
    ROW(
        OLD.id,
        OLD.donation_id,
        OLD.version,
        OLD.folio,
        OLD.verification_token,
        OLD.beneficiary_name,
        OLD.beneficiary_email,
        OLD.language,
        OLD.amount_minor,
        OLD.currency,
        OLD.donation_paid_at,
        OLD.concept_snapshot,
        OLD.template_version,
        OLD.storage_bucket,
        OLD.created_at
    )
    THEN
        RAISE EXCEPTION
            'Certificate identity is immutable';
    END IF;

    IF OLD.status IN (
        'archived','revoked','superseded'
    ) THEN

        IF ROW(
            NEW.storage_path,
            NEW.document_sha256,
            NEW.document_size_bytes,
            NEW.issued_at,
            NEW.archived_at
        )
        IS DISTINCT FROM
        ROW(
            OLD.storage_path,
            OLD.document_sha256,
            OLD.document_size_bytes,
            OLD.issued_at,
            OLD.archived_at
        )
        THEN
            RAISE EXCEPTION
                'Archived document is immutable';
        END IF;

    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN

        IF NOT (
            (OLD.status = 'pending'
                AND NEW.status = 'generating')
            OR (OLD.status = 'generating'
                AND NEW.status IN (
                    'archived','failed'
                ))
            OR (OLD.status = 'failed'
                AND NEW.status = 'generating')
            OR (OLD.status = 'archived'
                AND NEW.status IN (
                    'revoked','superseded'
                ))
        ) THEN
            RAISE EXCEPTION
                'Invalid certificate transition';
        END IF;

    END IF;

    IF OLD.status IN ('revoked','superseded')
        AND ROW(
            NEW.invalidated_at,
            NEW.invalidation_reason
        )
        IS DISTINCT FROM
        ROW(
            OLD.invalidated_at,
            OLD.invalidation_reason
        )
    THEN
        RAISE EXCEPTION
            'Invalidation history is immutable';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER guard_certificate
BEFORE UPDATE OR DELETE
ON library.certificates
FOR EACH ROW
EXECUTE FUNCTION library.guard_certificate();

CREATE FUNCTION library.enqueue_certificate_email()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
    IF NEW.status = 'archived'
        AND OLD.status <> 'archived'
    THEN

        INSERT INTO library.certificate_jobs (
            certificate_id,
            job_type
        )
        VALUES (
            NEW.id,
            'send_email'
        )
        ON CONFLICT (
            certificate_id, job_type
        ) DO NOTHING;

        INSERT INTO library.certificate_deliveries (
            certificate_id,
            recipient_email,
            delivery_type
        )
        VALUES (
            NEW.id,
            NEW.beneficiary_email,
            'automatic'
        );

        INSERT INTO library.certificate_events (
            certificate_id,
            event_type
        )
        VALUES (
            NEW.id,
            'certificate_archived'
        );

    END IF;

    IF NEW.status IN ('revoked','superseded')
        AND NEW.status IS DISTINCT FROM OLD.status
    THEN
        INSERT INTO library.certificate_events (
            certificate_id,
            event_type,
            event_details
        )
        VALUES (
            NEW.id,
            NEW.status,
            jsonb_build_object(
                'reason',
                NEW.invalidation_reason
            )
        );
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER enqueue_certificate_email
AFTER UPDATE OF status
ON library.certificates
FOR EACH ROW
EXECUTE FUNCTION library.enqueue_certificate_email();

CREATE FUNCTION library.guard_certificate_event()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
    RAISE EXCEPTION
        'Certificate audit events are append-only';
END;
$$;

CREATE TRIGGER guard_certificate_event
BEFORE UPDATE OR DELETE
ON library.certificate_events
FOR EACH ROW
EXECUTE FUNCTION library.guard_certificate_event();

DO $$
DECLARE
    t text;
BEGIN

    FOREACH t IN ARRAY ARRAY[
        'certificates',
        'certificate_jobs',
        'certificate_deliveries'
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
        'certificates',
        'certificate_jobs',
        'certificate_deliveries',
        'certificate_events'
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

REVOKE ALL ON SEQUENCE
library.certificate_serial_seq
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA library
FROM PUBLIC, anon, authenticated;

COMMIT;
