BEGIN;

DO $$
DECLARE
    v_author uuid;
    v_publisher uuid;
    v_work uuid;
    v_edition uuid;
    v_count integer;
    v_role text;
    v_table text;
BEGIN
    SELECT count(*) INTO v_count
    FROM pg_tables
    WHERE schemaname = 'library';

    IF v_count <> 10 THEN
        RAISE EXCEPTION 'Numero incorrecto de tablas';
    END IF;

    RAISE NOTICE 'OK: 10 tablas bibliograficas';

    SELECT count(*) INTO v_count
    FROM pg_class c
    JOIN pg_namespace n
        ON n.oid = c.relnamespace
    WHERE n.nspname = 'library'
        AND c.relkind = 'r'
        AND c.relrowsecurity
        AND c.relforcerowsecurity;

    IF v_count <> 10 THEN
        RAISE EXCEPTION 'RLS incompleto';
    END IF;

    RAISE NOTICE 'OK: RLS obligatorio en 10 tablas';

    IF (SELECT count(*) FROM library.categories) <> 10 THEN
        RAISE EXCEPTION 'Categorias incompletas';
    END IF;

    RAISE NOTICE 'OK: 10 categorias iniciales';

    INSERT INTO library.authors
        (display_name, nationality_code)
    VALUES ('Autor de laboratorio', 'MX')
    RETURNING id INTO v_author;

    INSERT INTO library.publishers
        (name, country_code)
    VALUES ('Editorial de laboratorio', 'MX')
    RETURNING id INTO v_publisher;

    INSERT INTO library.works
        (title, mexican_literature_eligible)
    VALUES ('Obra de laboratorio', true)
    RETURNING id INTO v_work;

    INSERT INTO library.work_authors
        (work_id, author_id)
    VALUES (v_work, v_author);

    INSERT INTO library.editions
        (work_id, publisher_id, isbn13)
    VALUES (v_work, v_publisher, '9780000000002')
    RETURNING id INTO v_edition;

    INSERT INTO library.catalog_offers (
        edition_id,
        reference_price_minor,
        reference_currency,
        donation_amount_minor,
        pricing_source,
        price_verified_at,
        active
    )
    VALUES (
        v_edition, 35000, 'MXN', 2000,
        'Laboratorio', now(), true
    );

    RAISE NOTICE 'OK: cadena bibliografica completa';

    BEGIN
        INSERT INTO library.editions (work_id, isbn13)
        VALUES (v_work, '9780000000002');

        RAISE EXCEPTION 'ISBN duplicado permitido';

    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'OK: ISBN duplicado rechazado';
    END;

    BEGIN
        INSERT INTO library.editions (work_id, isbn13)
        VALUES (v_work, 'ISBN-INVALIDO');

        RAISE EXCEPTION 'Formato invalido permitido';

    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK: formato ISBN invalido rechazado';
    END;

    BEGIN
        INSERT INTO library.catalog_offers (
            edition_id,
            reference_price_minor,
            reference_currency,
            donation_amount_minor
        )
        VALUES (v_edition, 35000, 'MXN', -2000);

        RAISE EXCEPTION 'Importe negativo permitido';

    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK: importe negativo rechazado';
    END;

    BEGIN
        INSERT INTO library.catalog_offers (
            edition_id,
            reference_price_minor,
            reference_currency,
            donation_amount_minor,
            active
        )
        VALUES (v_edition, 35000, 'MXN', 2000, true);

        RAISE EXCEPTION 'Oferta sin verificar permitida';

    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK: oferta sin verificar rechazada';
    END;

    BEGIN
        INSERT INTO library.catalog_offers (
            edition_id,
            reference_price_minor,
            reference_currency,
            donation_amount_minor,
            pricing_source,
            price_verified_at,
            active
        )
        VALUES (
            v_edition, 35000, 'MXN', 2000,
            'Laboratorio', now(), true
        );

        RAISE EXCEPTION 'Segunda oferta activa permitida';

    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'OK: segunda oferta activa rechazada';
    END;

    BEGIN
        INSERT INTO library.editions (work_id)
        VALUES ('00000000-0000-0000-0000-000000000001');

        RAISE EXCEPTION 'Referencia inexistente permitida';

    EXCEPTION WHEN foreign_key_violation THEN
        RAISE NOTICE 'OK: integridad referencial';
    END;

    FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
        IF has_schema_privilege(
            v_role, 'library', 'USAGE'
        ) THEN
            RAISE EXCEPTION 'Acceso indebido: %', v_role;
        END IF;

        FOR v_table IN
            SELECT tablename
            FROM pg_tables
            WHERE schemaname = 'library'
        LOOP
            IF has_table_privilege(
                v_role,
                format('library.%I', v_table),
                'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'
            ) THEN
                RAISE EXCEPTION
                    'Privilegios indebidos: % / %',
                    v_role, v_table;
            END IF;
        END LOOP;

        RAISE NOTICE
            'OK: privilegios denegados a %', v_role;
    END LOOP;
END;
$$;

SET LOCAL ROLE anon;

DO $$
BEGIN
    BEGIN
        PERFORM count(*) FROM library.works;

        RAISE EXCEPTION 'Lectura anonima permitida';

    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'OK: lectura anonima bloqueada';
    END;
END;
$$;

RESET ROLE;

SET LOCAL ROLE authenticated;

DO $$
BEGIN
    BEGIN
        INSERT INTO library.authors (display_name)
        VALUES ('Insercion no autorizada');

        RAISE EXCEPTION 'Escritura indebida permitida';

    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'OK: escritura no autorizada bloqueada';
    END;
END;
$$;

RESET ROLE;

ROLLBACK;

SELECT 'PRUEBAS BIBLIOGRAFICAS SUPERADAS' AS resultado;
