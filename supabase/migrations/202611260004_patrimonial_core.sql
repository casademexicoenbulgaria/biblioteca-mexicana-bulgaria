BEGIN;

CREATE SEQUENCE library.inventory_serial_seq
    AS bigint
    START WITH 1
    NO CYCLE;

CREATE TABLE library.acquisition_batches (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    batch_reference text NOT NULL UNIQUE,

    acquisition_type text NOT NULL
        CHECK (acquisition_type IN (
            'purchase',
            'physical_donation',
            'institutional_transfer',
            'other'
        )),

    supplier_name text,

    donor_id uuid
        REFERENCES library.donors(id),

    origin_country text,

    status text NOT NULL DEFAULT 'planned'
        CHECK (status IN (
            'planned',
            'ordered',
            'in_transit',
            'received',
            'closed',
            'cancelled'
        )),

    ordered_at timestamptz,

    received_at timestamptz,

    external_reference text,

    notes text,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE library.acquisition_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    batch_id uuid NOT NULL
        REFERENCES library.acquisition_batches(id),

    edition_id uuid NOT NULL
        REFERENCES library.editions(id),

    donation_item_id uuid
        REFERENCES library.donation_items(id),

    quantity integer NOT NULL
        CHECK (quantity BETWEEN 1 AND 100000),

    unit_cost_minor bigint
        CHECK (unit_cost_minor >= 0),

    cost_currency text
        CHECK (
            cost_currency IS NULL
            OR cost_currency ~ '^[A-Z]{3}$'
        ),

    reference_unit_value_minor bigint
        CHECK (reference_unit_value_minor >= 0),

    reference_value_currency text
        CHECK (
            reference_value_currency IS NULL
            OR reference_value_currency ~ '^[A-Z]{3}$'
        ),

    created_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE (id, edition_id),

    CHECK (
        (unit_cost_minor IS NULL)
        = (cost_currency IS NULL)
    ),

    CHECK (
        (reference_unit_value_minor IS NULL)
        = (reference_value_currency IS NULL)
    )
);

CREATE TABLE library.acquisition_expenses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    batch_id uuid NOT NULL
        REFERENCES library.acquisition_batches(id),

    expense_type text NOT NULL
        CHECK (expense_type IN (
            'transport',
            'customs',
            'insurance',
            'handling',
            'storage',
            'other'
        )),

    description text,

    amount_minor bigint NOT NULL
        CHECK (amount_minor > 0),

    currency text NOT NULL
        CHECK (currency ~ '^[A-Z]{3}$'),

    external_reference text,

    incurred_at timestamptz NOT NULL DEFAULT now(),

    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE library.locations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    parent_id uuid
        REFERENCES library.locations(id),

    location_code text NOT NULL UNIQUE,

    name text NOT NULL,

    location_type text NOT NULL
        CHECK (location_type IN (
            'building',
            'room',
            'section',
            'shelf',
            'storage',
            'other'
        )),

    active boolean NOT NULL DEFAULT true,

    created_at timestamptz NOT NULL DEFAULT now(),

    CHECK (parent_id IS DISTINCT FROM id)
);

CREATE TABLE library.physical_copies (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    inventory_code text NOT NULL UNIQUE,

    edition_id uuid NOT NULL
        REFERENCES library.editions(id),

    acquisition_item_id uuid NOT NULL,

    location_id uuid
        REFERENCES library.locations(id),

    status text NOT NULL DEFAULT 'received'
        CHECK (status IN (
            'received',
            'catalogued',
            'available',
            'on_loan',
            'restoration',
            'lost',
            'withdrawn'
        )),

    condition_grade text NOT NULL DEFAULT 'unknown'
        CHECK (condition_grade IN (
            'new',
            'excellent',
            'good',
            'fair',
            'poor',
            'unknown'
        )),

    received_at timestamptz NOT NULL DEFAULT now(),

    catalogued_at timestamptz,

    dedication_notes text,

    internal_notes text,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now(),

    FOREIGN KEY (acquisition_item_id, edition_id)
        REFERENCES library.acquisition_items(id, edition_id),

    CHECK (
        status NOT IN (
            'catalogued','available','on_loan'
        )
        OR catalogued_at IS NOT NULL
    )
);

CREATE TABLE library.inventory_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    physical_copy_id uuid NOT NULL
        REFERENCES library.physical_copies(id),

    event_type text NOT NULL,

    previous_status text,

    new_status text,

    previous_location_id uuid
        REFERENCES library.locations(id),

    new_location_id uuid
        REFERENCES library.locations(id),

    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX acquisition_items_batch_idx
ON library.acquisition_items (batch_id);

CREATE INDEX acquisition_items_donation_idx
ON library.acquisition_items (donation_item_id);

CREATE INDEX physical_copies_edition_idx
ON library.physical_copies (edition_id);

CREATE INDEX physical_copies_acquisition_idx
ON library.physical_copies (acquisition_item_id);

CREATE INDEX physical_copies_location_idx
ON library.physical_copies (location_id);

CREATE INDEX inventory_events_copy_idx
ON library.inventory_events
    (physical_copy_id, created_at);

CREATE FUNCTION library.guard_acquisition_item()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
    v_edition uuid;
    v_status text;
    v_quantity integer;
    v_allocated bigint;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF ROW(
            NEW.id,
            NEW.edition_id,
            NEW.batch_id,
            NEW.donation_item_id
        ) IS DISTINCT FROM ROW(
            OLD.id,
            OLD.edition_id,
            OLD.batch_id,
            OLD.donation_item_id
        ) THEN
            RAISE EXCEPTION
                'Acquisition identity is immutable';
        END IF;

        IF NEW.quantity < (
            SELECT count(*)
            FROM library.physical_copies
            WHERE acquisition_item_id = OLD.id
        ) THEN
            RAISE EXCEPTION
                'Quantity below physical inventory';
        END IF;
    END IF;

    IF NEW.donation_item_id IS NOT NULL THEN

        SELECT i.edition_id, d.status, i.quantity
        INTO v_edition, v_status, v_quantity
        FROM library.donation_items i
        JOIN library.donations d
            ON d.id = i.donation_id
        WHERE i.id = NEW.donation_item_id
        FOR UPDATE OF d;

        IF NOT FOUND
            OR v_edition IS DISTINCT FROM NEW.edition_id
            OR v_status <> 'paid'
        THEN
            RAISE EXCEPTION
                'Invalid funded acquisition';
        END IF;

        SELECT coalesce(sum(quantity),0)
        INTO v_allocated
        FROM library.acquisition_items
        WHERE donation_item_id = NEW.donation_item_id
            AND id <> NEW.id;

        IF v_allocated + NEW.quantity > v_quantity THEN
            RAISE EXCEPTION
                'Donation quantity exceeded';
        END IF;

    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER guard_acquisition_item
BEFORE INSERT OR UPDATE
ON library.acquisition_items
FOR EACH ROW
EXECUTE FUNCTION library.guard_acquisition_item();

CREATE FUNCTION library.prepare_physical_copy()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
    v_quantity integer;
    v_existing bigint;
    v_serial bigint;
    v_batch_status text;
BEGIN
    SELECT i.quantity, b.status
    INTO v_quantity, v_batch_status
    FROM library.acquisition_items i
    JOIN library.acquisition_batches b
        ON b.id = i.batch_id
    WHERE i.id = NEW.acquisition_item_id
    FOR UPDATE OF i, b;

    IF NOT FOUND
        OR v_batch_status NOT IN ('received','closed')
    THEN
        RAISE EXCEPTION
            'Acquisition has not been received';
    END IF;

    SELECT count(*)
    INTO v_existing
    FROM library.physical_copies
    WHERE acquisition_item_id =
        NEW.acquisition_item_id;

    IF v_existing >= v_quantity THEN
        RAISE EXCEPTION
            'Acquisition quantity exceeded';
    END IF;

    IF NEW.status <> 'received' THEN
        RAISE EXCEPTION
            'New physical copy must begin as received';
    END IF;

    v_serial := nextval(
        'library.inventory_serial_seq'::regclass
    );

    NEW.inventory_code :=
        'BMB-INV-' ||
        lpad(
            v_serial::text,
            greatest(8, length(v_serial::text)),
            '0'
        );

    RETURN NEW;
END;
$$;

CREATE TRIGGER prepare_physical_copy
BEFORE INSERT
ON library.physical_copies
FOR EACH ROW
EXECUTE FUNCTION library.prepare_physical_copy();

CREATE FUNCTION library.guard_physical_copy()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION
            'Physical inventory deletion prohibited';
    END IF;

    IF ROW(
        NEW.id,
        NEW.inventory_code,
        NEW.edition_id,
        NEW.acquisition_item_id,
        NEW.received_at,
        NEW.created_at
    )
    IS DISTINCT FROM
    ROW(
        OLD.id,
        OLD.inventory_code,
        OLD.edition_id,
        OLD.acquisition_item_id,
        OLD.received_at,
        OLD.created_at
    )
    THEN
        RAISE EXCEPTION
            'Physical copy identity is immutable';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER guard_physical_copy
BEFORE UPDATE OR DELETE
ON library.physical_copies
FOR EACH ROW
EXECUTE FUNCTION library.guard_physical_copy();

CREATE FUNCTION library.record_inventory_event()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN

        INSERT INTO library.inventory_events (
            physical_copy_id,
            event_type,
            new_status,
            new_location_id
        )
        VALUES (
            NEW.id,
            'physical_copy_received',
            NEW.status,
            NEW.location_id
        );

    ELSIF ROW(
        NEW.status,
        NEW.location_id
    )
    IS DISTINCT FROM ROW(
        OLD.status,
        OLD.location_id
    )
    THEN

        INSERT INTO library.inventory_events (
            physical_copy_id,
            event_type,
            previous_status,
            new_status,
            previous_location_id,
            new_location_id
        )
        VALUES (
            NEW.id,
            'inventory_updated',
            OLD.status,
            NEW.status,
            OLD.location_id,
            NEW.location_id
        );

    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER record_inventory_event
AFTER INSERT OR UPDATE
ON library.physical_copies
FOR EACH ROW
EXECUTE FUNCTION library.record_inventory_event();

CREATE TRIGGER protect_inventory_events
BEFORE UPDATE OR DELETE
ON library.inventory_events
FOR EACH ROW
EXECUTE FUNCTION library.guard_certificate_event();

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'acquisition_batches',
        'physical_copies'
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
        'acquisition_batches',
        'acquisition_items',
        'acquisition_expenses',
        'locations',
        'physical_copies',
        'inventory_events'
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
library.inventory_serial_seq
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA library
FROM PUBLIC, anon, authenticated;

COMMIT;
