BEGIN;

DO $$
DECLARE
    v_work uuid;
    v_edition uuid;
    v_other_edition uuid;
    v_batch uuid;
    v_item uuid;
    v_location uuid;
    v_copy uuid;
    v_donor uuid;
    v_donation uuid;
    v_donation_item uuid;
BEGIN

    IF (
        SELECT count(*) FROM pg_tables
        WHERE schemaname = 'library'
    ) <> 25 THEN
        RAISE EXCEPTION 'Expected 25 tables';
    END IF;

    RAISE NOTICE 'OK: 25 tablas totales';

    IF (
        SELECT count(*)
        FROM pg_class c
        JOIN pg_namespace n
            ON n.oid = c.relnamespace
        WHERE n.nspname = 'library'
            AND c.relkind = 'r'
            AND c.relrowsecurity
            AND c.relforcerowsecurity
    ) <> 25 THEN
        RAISE EXCEPTION 'Incomplete RLS';
    END IF;

    RAISE NOTICE 'OK: RLS en 25 tablas';

    INSERT INTO library.works (
        title,
        mexican_literature_eligible
    )
    VALUES (
        'Obra ficticia de laboratorio',
        true
    )
    RETURNING id INTO v_work;

    INSERT INTO library.editions (work_id)
    VALUES (v_work)
    RETURNING id INTO v_edition;

    INSERT INTO library.editions (work_id)
    VALUES (v_work)
    RETURNING id INTO v_other_edition;

    INSERT INTO library.acquisition_batches (
        batch_reference,
        acquisition_type
    )
    VALUES (
        'TEST-BATCH-001',
        'physical_donation'
    )
    RETURNING id INTO v_batch;

    INSERT INTO library.acquisition_items (
        batch_id,
        edition_id,
        quantity
    )
    VALUES (
        v_batch,
        v_edition,
        1
    )
    RETURNING id INTO v_item;

    RAISE NOTICE
        'OK: donacion fisica independiente de Stripe';

    BEGIN
        INSERT INTO library.physical_copies (
            edition_id,
            acquisition_item_id
        )
        VALUES (v_edition, v_item);

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Copy accepted before receipt';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE
            'OK: recepcion fisica obligatoria';
    END;

    UPDATE library.acquisition_batches
    SET status = 'received',
        received_at = now()
    WHERE id = v_batch;

    BEGIN
        INSERT INTO library.physical_copies (
            edition_id,
            acquisition_item_id
        )
        VALUES (v_other_edition, v_item);

        RAISE EXCEPTION
            'Mismatched edition accepted';

    EXCEPTION WHEN foreign_key_violation THEN
        RAISE NOTICE
            'OK: edicion incorrecta rechazada';
    END;

    INSERT INTO library.locations (
        location_code,
        name,
        location_type
    )
    VALUES (
        'TEST-SHELF-001',
        'Estante ficticio',
        'shelf'
    )
    RETURNING id INTO v_location;

    INSERT INTO library.physical_copies (
        edition_id,
        acquisition_item_id,
        location_id
    )
    VALUES (
        v_edition,
        v_item,
        v_location
    )
    RETURNING id INTO v_copy;

    IF NOT EXISTS (
        SELECT 1
        FROM library.physical_copies
        WHERE id = v_copy
            AND inventory_code ~ '^BMB-INV-[0-9]+$'
    ) THEN
        RAISE EXCEPTION 'Inventory code missing';
    END IF;

    RAISE NOTICE
        'OK: identificador patrimonial automatico';

    BEGIN
        INSERT INTO library.physical_copies (
            edition_id,
            acquisition_item_id
        )
        VALUES (v_edition, v_item);

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Acquisition overallocated';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE
            'OK: exceso de ejemplares rechazado';
    END;

    UPDATE library.physical_copies
    SET status = 'catalogued',
        catalogued_at = now()
    WHERE id = v_copy;

    IF (
        SELECT count(*)
        FROM library.inventory_events
        WHERE physical_copy_id = v_copy
    ) <> 2 THEN
        RAISE EXCEPTION 'Inventory history missing';
    END IF;

    RAISE NOTICE
        'OK: historial patrimonial automatico';

    BEGIN
        DELETE FROM library.physical_copies
        WHERE id = v_copy;

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Inventory deletion allowed';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE
            'OK: eliminacion patrimonial bloqueada';
    END;

    BEGIN
        UPDATE library.inventory_events
        SET event_type = 'altered'
        WHERE physical_copy_id = v_copy;

        RAISE EXCEPTION USING
            ERRCODE = 'XX000',
            MESSAGE = 'Inventory history altered';

    EXCEPTION WHEN raise_exception THEN
        RAISE NOTICE
            'OK: historial patrimonial protegido';
    END;

    INSERT INTO library.acquisition_expenses (
        batch_id,
        expense_type,
        amount_minor,
        currency
    )
    VALUES (
        v_batch,
        'transport',
        2500,
        'EUR'
    );

    RAISE NOTICE
        'OK: gastos logisticos registrados';

END;
$$;

SET LOCAL ROLE anon;

DO $$
BEGIN
    BEGIN
        PERFORM count(*)
        FROM library.physical_copies;

        RAISE EXCEPTION 'Unauthorized inventory access';

    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE
            'OK: inventario interno protegido';
    END;
END;
$$;

RESET ROLE;

ROLLBACK;

SELECT 'PRUEBAS PATRIMONIALES SUPERADAS'
    AS resultado;
