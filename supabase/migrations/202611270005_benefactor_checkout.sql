BEGIN;

ALTER TABLE library.donations
    DROP CONSTRAINT donations_currency_check,
    ADD CONSTRAINT donations_currency_check
        CHECK (currency IN ('EUR','MXN'));

ALTER TABLE library.donation_items
    DROP CONSTRAINT donation_items_currency_check,
    ADD CONSTRAINT donation_items_currency_check
        CHECK (currency IN ('EUR','MXN'));

ALTER TABLE library.payments
    DROP CONSTRAINT payments_currency_check,
    ADD CONSTRAINT payments_currency_check
        CHECK (currency IN ('EUR','MXN'));

ALTER TABLE library.certificates
    DROP CONSTRAINT certificates_currency_check,
    ADD CONSTRAINT certificates_currency_check
        CHECK (currency IN ('EUR','MXN'));

ALTER TABLE library.donors
    DROP CONSTRAINT donors_donor_type_check,
    ADD CONSTRAINT donors_donor_type_check
        CHECK (donor_type IN (
            'individual',
            'organization',
            'family',
            'company',
            'institution'
        ));

ALTER TABLE library.donations
    ALTER COLUMN donor_id DROP NOT NULL,
    ALTER COLUMN donor_name_snapshot DROP NOT NULL,
    ALTER COLUMN donor_email_snapshot DROP NOT NULL,
    ADD COLUMN recognition_mode text;

UPDATE library.donations
SET recognition_mode =
    CASE WHEN public_recognition
        THEN 'public'
        ELSE 'private'
    END;

ALTER TABLE library.donations
    ALTER COLUMN recognition_mode SET DEFAULT 'private',
    ALTER COLUMN recognition_mode SET NOT NULL,
    ADD CONSTRAINT donations_recognition_mode_check
        CHECK (recognition_mode IN (
            'private','public','anonymous'
        )),
    ADD CONSTRAINT donations_recognition_identity_check
        CHECK (
            (
                recognition_mode = 'anonymous'
                AND donor_id IS NULL
                AND donor_name_snapshot IS NULL
                AND donor_email_snapshot IS NULL
                AND recognition_name IS NULL
                AND recognition_consent_at IS NULL
                AND NOT public_recognition
            )
            OR
            (
                recognition_mode IN ('private','public')
                AND donor_id IS NOT NULL
                AND donor_name_snapshot IS NOT NULL
                AND donor_email_snapshot IS NOT NULL
                AND (
                    recognition_mode <> 'public'
                    OR recognition_consent_at IS NOT NULL
                )
                AND (
                    NOT public_recognition
                    OR recognition_mode = 'public'
                )
            )
        );

ALTER TABLE library.payments
    ALTER COLUMN provider_session_id DROP NOT NULL,
    ADD CONSTRAINT payments_provider_reference_check
        CHECK (
            provider_session_id IS NOT NULL
            OR provider_payment_intent_id IS NOT NULL
        );

CREATE FUNCTION library.guard_recognition_mode()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
    IF OLD.status <> 'draft'
       AND NEW.recognition_mode
           IS DISTINCT FROM OLD.recognition_mode
    THEN
        RAISE EXCEPTION
            'Recognition mode is locked';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER guard_recognition_mode
BEFORE UPDATE ON library.donations
FOR EACH ROW
EXECUTE FUNCTION library.guard_recognition_mode();

REVOKE ALL ON FUNCTION
    library.guard_recognition_mode()
FROM PUBLIC, anon, authenticated;


CREATE OR REPLACE FUNCTION library.enqueue_certificate()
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
        OR NEW.recognition_mode = 'anonymous'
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

ALTER TABLE library.certificates
    ALTER COLUMN template_version
    SET DEFAULT 'bilingual-es-bg-v1';

COMMIT;
