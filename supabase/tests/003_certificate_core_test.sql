BEGIN;

DO $$
DECLARE
    v_donor uuid;
    v_donation uuid;
    v_certificate uuid;
    v_count integer;
BEGIN

    SELECT count(*) INTO v_count
    FROM pg_tables
    WHERE schemaname = 'library';

    IF v_count <> 19 THEN
        RAISE EXCEPTION 'Expected 19 tables';
    END IF;

    RAISE NOTICE 'OK: 19 tablas totales';

    SELECT count(*) INTO v_count
    FROM pg_class c
    JOIN pg_namespace n
        ON n.oid = c.relnamespace
    WHERE n.nspname = 'library'
        AND c.relkind = 'r'
        AND c.relrowsecurity
        AND c.relforcerowsecurity;

    IF v_count <> 19 THEN
        RAISE EXCEPTION 'Incomplete RLS';
    END IF;

    RAISE NOTICE 'OK: RLS en 19 tablas';

    INSERT INTO library.donors (
        full_name,
        email
    )
    VALUES (
        'Benefactor ficticio',
        'benefactor@example.invalid'
    )
    RETURNING id INTO v_donor;

    INSERT INTO library.donations (
        donor_id,
        donation_mode,
        amount_minor,
        donor_name_snapshot,
        donor_email_snapshot,
        terms_version,
        terms_accepted_at
    )
    VALUES (
        v_donor,
        'free_contribution',
        5000,
        'Benefactor ficticio',
        'benefactor@example.invalid',
        'test-v1',
        now()
    )
    RETURNING id INTO v_donation;

    INSERT INTO library.donation_items (
        donation_id,
        item_type,
        title_snapshot,
        unit_amount_minor
    )
    VALUES (
        v_donation,
        'free_contribution',
        'Aportacion al patrimonio bibliografico',
        5000
    );

    UPDATE library.donations
    SET status = 'pending_payment'
    WHERE id = v_donation;

    IF EXISTS (
        SELECT 1
        FROM library.certificates
        WHERE donation_id = v_donation
    ) THEN
        RAISE EXCEPTION
            'Certificate generated before payment';
    END IF;

    RAISE NOTICE
        'OK: sin certificado antes del pago';

    INSERT INTO library.payments (
        donation_id,
        environment,
        provider_session_id,
        provider_payment_intent_id,
        status,
        amount_minor,
        confirmed_at
    )
    VALUES (
        v_donation,
        'test',
        'cs_test_certificate_001',
        'pi_test_certificate_001',
        'succeeded',
        5000,
        now()
    );

    UPDATE library.donations
    SET status = 'paid',
        paid_at = now()
    WHERE id = v_donation;

    SELECT id INTO v_certificate
    FROM library.certificates
    WHERE donation_id = v_donation;

    IF v_certificate IS NULL THEN
        RAISE EXCEPTION
            'Automatic certificate not created';
    END IF;

    RAISE NOTICE
        'OK: obligacion documental automatica';

    IF NOT EXISTS (
        SELECT 1
        FROM library.certificate_jobs
        WHERE certificate_id = v_certificate
            AND job_type = 'generate_and_archive'
            AND status = 'pending'
            AND next_attempt_at <= now()
    ) THEN
        RAISE EXCEPTION
            'Missing immediate generation job';
    END IF;

    RAISE NOTICE
        'OK: generacion programada inmediatamente';

    UPDATE library.donations
    SET status = 'paid'
    WHERE id = v_donation;

    IF (
        SELECT count(*)
        FROM library.certificates
        WHERE donation_id = v_donation
    ) <> 1 THEN
        RAISE EXCEPTION 'Duplicate certificate';
    END IF;

    RAISE NOTICE
        'OK: certificado no duplicado';

    IF EXISTS (
        SELECT 1
        FROM library.certificate_jobs
        WHERE certificate_id = v_certificate
            AND job_type = 'send_email'
    ) THEN
        RAISE EXCEPTION 'Email queued before archive';
    END IF;

    RAISE NOTICE
        'OK: archivo obligatorio antes del envio';

    UPDATE library.certificates
    SET status = 'generating'
    WHERE id = v_certificate;

    BEGIN
        UPDATE library.certificates
        SET status = 'archived'
        WHERE id = v_certificate;

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Incomplete archive accepted';

    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE
            'OK: archivo incompleto rechazado';
    END;

    UPDATE library.certificates
    SET status = 'failed'
    WHERE id = v_certificate;

    UPDATE library.certificates
    SET status = 'generating'
    WHERE id = v_certificate;

    RAISE NOTICE
        'OK: recuperacion tras fallo de generacion';

    UPDATE library.certificates
    SET
        status = 'archived',
        storage_path =
            v_certificate::text || '/v1.pdf',
        document_sha256 = repeat('a',64),
        document_size_bytes = 25000,
        issued_at = now(),
        archived_at = now()
    WHERE id = v_certificate;

    IF NOT EXISTS (
        SELECT 1
        FROM library.certificate_jobs
        WHERE certificate_id = v_certificate
            AND job_type = 'send_email'
            AND status = 'pending'
    ) THEN
        RAISE EXCEPTION
            'Automatic email job missing';
    END IF;

    RAISE NOTICE
        'OK: envio automatico tras archivo';

    IF NOT EXISTS (
        SELECT 1
        FROM library.certificate_deliveries
        WHERE certificate_id = v_certificate
            AND recipient_email =
                'benefactor@example.invalid'
            AND delivery_type = 'automatic'
    ) THEN
        RAISE EXCEPTION
            'Missing delivery record';
    END IF;

    RAISE NOTICE
        'OK: destinatario registrado';

    BEGIN
        UPDATE library.certificates
        SET document_sha256 = repeat('b',64)
        WHERE id = v_certificate;

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Archive hash changed';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE
            'OK: huella documental protegida';
    END;

    BEGIN
        UPDATE library.certificates
        SET beneficiary_name = 'Nombre alterado'
        WHERE id = v_certificate;

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Beneficiary changed';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE
            'OK: identidad documental protegida';
    END;

    BEGIN
        DELETE FROM library.certificates
        WHERE id = v_certificate;

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Certificate deleted';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE
            'OK: eliminacion prohibida';
    END;

    BEGIN
        UPDATE library.certificate_events
        SET event_type = 'altered'
        WHERE certificate_id = v_certificate;

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Audit history altered';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE
            'OK: historial documental protegido';
    END;

    UPDATE library.certificates
    SET
        status = 'revoked',
        invalidated_at = now(),
        invalidation_reason = 'Prueba de laboratorio'
    WHERE id = v_certificate;

    IF NOT EXISTS (
        SELECT 1
        FROM library.certificates
        WHERE id = v_certificate
            AND status = 'revoked'
            AND document_sha256 = repeat('a',64)
    ) THEN
        RAISE EXCEPTION
            'Revoked document was not preserved';
    END IF;

    RAISE NOTICE
        'OK: revocacion conserva documento original';

END;
$$;

SET LOCAL ROLE anon;

DO $$
BEGIN
    BEGIN
        PERFORM count(*)
        FROM library.certificates;

        RAISE EXCEPTION
            'Unauthorized certificate access';

    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE
            'OK: certificados privados';
    END;
END;
$$;

RESET ROLE;

ROLLBACK;

SELECT 'PRUEBAS DOCUMENTALES SUPERADAS' AS resultado;
