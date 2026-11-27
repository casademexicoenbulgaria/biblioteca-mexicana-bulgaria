BEGIN;

DO $$
DECLARE
    v_donor uuid;
    v_donation uuid;
    v_item uuid;
    v_count integer;
BEGIN

    SELECT count(*)
    INTO v_count
    FROM pg_tables
    WHERE schemaname = 'library';

    IF v_count <> 15 THEN
        RAISE EXCEPTION 'Expected 15 tables';
    END IF;

    RAISE NOTICE 'OK: 15 tablas totales';

    SELECT count(*)
    INTO v_count
    FROM pg_class c
    JOIN pg_namespace n
        ON n.oid = c.relnamespace
    WHERE n.nspname = 'library'
        AND c.relkind = 'r'
        AND c.relrowsecurity
        AND c.relforcerowsecurity;

    IF v_count <> 15 THEN
        RAISE EXCEPTION 'Incomplete RLS';
    END IF;

    RAISE NOTICE 'OK: RLS en 15 tablas';

    INSERT INTO library.donors (
        full_name,
        email
    )
    VALUES (
        'Donante ficticio',
        'donante@example.invalid'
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
        2500,
        'Donante ficticio',
        'donante@example.invalid',
        'test-v1',
        now()
    )
    RETURNING id INTO v_donation;

    BEGIN
        UPDATE library.donations
        SET status = 'paid',
            paid_at = now()
        WHERE id = v_donation;

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Unexpected paid donation';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE 'OK: pago directo rechazado';
    END;

    INSERT INTO library.donation_items (
        donation_id,
        item_type,
        title_snapshot,
        unit_amount_minor
    )
    VALUES (
        v_donation,
        'free_contribution',
        'Aportacion libre',
        2000
    )
    RETURNING id INTO v_item;

    BEGIN
        UPDATE library.donations
        SET status = 'pending_payment'
        WHERE id = v_donation;

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Incorrect total accepted';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE 'OK: total incorrecto rechazado';
    END;

    UPDATE library.donation_items
    SET unit_amount_minor = 2500
    WHERE id = v_item;

    UPDATE library.donations
    SET status = 'pending_payment'
    WHERE id = v_donation;

    RAISE NOTICE 'OK: donacion preparada para pago';

    BEGIN
        UPDATE library.donation_items
        SET unit_amount_minor = 100
        WHERE id = v_item;

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Locked item changed';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE 'OK: concepto historico protegido';
    END;

    BEGIN
        UPDATE library.donations
        SET amount_minor = 100
        WHERE id = v_donation;

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Locked amount changed';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE 'OK: importe historico protegido';
    END;

    BEGIN
        UPDATE library.donations
        SET status = 'paid',
            paid_at = now()
        WHERE id = v_donation;

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Unconfirmed payment accepted';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE 'OK: pago confirmado obligatorio';
    END;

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
        'cs_test_biblioteca_001',
        'pi_test_biblioteca_001',
        'succeeded',
        2500,
        now()
    );

    UPDATE library.donations
    SET status = 'paid',
        paid_at = now()
    WHERE id = v_donation;

    RAISE NOTICE 'OK: pago simulado confirmado';

    BEGIN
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
            'cs_test_biblioteca_002',
            'pi_test_biblioteca_002',
            'succeeded',
            2500,
            now()
        );

        RAISE EXCEPTION
            'Duplicate confirmed payment accepted';

    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'OK: segundo pago confirmado rechazado';
    END;

    INSERT INTO library.payment_events (
        environment,
        provider_event_id,
        event_type,
        payload_sha256,
        signature_verified_at
    )
    VALUES (
        'test',
        'evt_test_biblioteca_001',
        'checkout.session.completed',
        repeat('a',64),
        now()
    );

    BEGIN
        INSERT INTO library.payment_events (
            environment,
            provider_event_id,
            event_type,
            payload_sha256,
            signature_verified_at
        )
        VALUES (
            'test',
            'evt_test_biblioteca_001',
            'checkout.session.completed',
            repeat('a',64),
            now()
        );

        RAISE EXCEPTION 'Duplicate event accepted';

    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'OK: evento duplicado rechazado';
    END;

    IF has_table_privilege(
        'anon',
        'library.donors',
        'SELECT'
    ) OR has_table_privilege(
        'authenticated',
        'library.payments',
        'SELECT'
    ) THEN
        RAISE EXCEPTION 'Unauthorized privileges';
    END IF;

    RAISE NOTICE 'OK: datos financieros privados';

END;
$$;

SET LOCAL ROLE anon;

DO $$
BEGIN
    BEGIN
        PERFORM count(*) FROM library.donors;

        RAISE EXCEPTION 'Unauthorized donor access';

    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'OK: datos personales inaccesibles';
    END;
END;
$$;

RESET ROLE;

ROLLBACK;

SELECT 'PRUEBAS FINANCIERAS SUPERADAS' AS resultado;
