BEGIN;

CREATE SCHEMA IF NOT EXISTS library;

REVOKE ALL ON SCHEMA library FROM PUBLIC;
REVOKE ALL ON SCHEMA library FROM anon, authenticated;

CREATE TABLE library.authors (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    display_name text NOT NULL
        CHECK (length(trim(display_name)) > 0),
    sort_name text,
    nationality_code text,
    biography text,
    birth_year integer,
    death_year integer,
    external_references jsonb NOT NULL DEFAULT '{}',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (
        death_year IS NULL
        OR birth_year IS NULL
        OR death_year >= birth_year
    )
);

CREATE TABLE library.publishers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL
        CHECK (length(trim(name)) > 0),
    country_code text,
    website_url text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE library.works (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL
        CHECK (length(trim(title)) > 0),
    original_language text,
    first_publication_year integer,
    description text,
    description_rights_basis text,
    mexican_literature_eligible boolean
        NOT NULL DEFAULT false,
    eligibility_notes text,
    editorial_status text NOT NULL DEFAULT 'draft'
        CHECK (editorial_status IN (
            'draft',
            'reviewed',
            'published',
            'archived'
        )),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE library.work_authors (
    work_id uuid NOT NULL
        REFERENCES library.works(id),
    author_id uuid NOT NULL
        REFERENCES library.authors(id),
    contribution_role text NOT NULL DEFAULT 'author'
        CHECK (contribution_role IN (
            'author',
            'coauthor',
            'editor',
            'compiler',
            'translator',
            'illustrator',
            'other'
        )),
    display_order integer NOT NULL DEFAULT 1
        CHECK (display_order > 0),
    PRIMARY KEY (
        work_id,
        author_id,
        contribution_role
    )
);

CREATE TABLE library.categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL UNIQUE,
    name_es text NOT NULL,
    name_bg text,
    name_en text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE library.work_categories (
    work_id uuid NOT NULL
        REFERENCES library.works(id),
    category_id uuid NOT NULL
        REFERENCES library.categories(id),
    PRIMARY KEY (work_id, category_id)
);

CREATE TABLE library.editions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id uuid NOT NULL
        REFERENCES library.works(id),
    publisher_id uuid
        REFERENCES library.publishers(id),
    isbn13 text UNIQUE
        CHECK (
            isbn13 IS NULL
            OR isbn13 ~ '^[0-9]{13}$'
        ),
    edition_title text,
    publication_year integer,
    language_code text,
    edition_number text,
    page_count integer CHECK (page_count > 0),
    binding_type text,
    format_type text NOT NULL DEFAULT 'print'
        CHECK (format_type IN (
            'print',
            'ebook',
            'audiobook',
            'other'
        )),
    cover_url text,
    cover_rights_basis text,
    editorial_status text NOT NULL DEFAULT 'draft'
        CHECK (editorial_status IN (
            'draft',
            'reviewed',
            'published',
            'archived'
        )),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE library.metadata_sources (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    source_type text NOT NULL
        CHECK (source_type IN (
            'manual',
            'api',
            'csv',
            'publisher',
            'distributor',
            'other'
        )),
    license_reference text,
    terms_reference text,
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE library.edition_source_records (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    edition_id uuid NOT NULL
        REFERENCES library.editions(id),
    source_id uuid NOT NULL
        REFERENCES library.metadata_sources(id),
    external_id text NOT NULL,
    source_url text,
    retrieved_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (source_id, external_id)
);

CREATE TABLE library.catalog_offers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    edition_id uuid NOT NULL
        REFERENCES library.editions(id),
    reference_price_minor bigint NOT NULL
        CHECK (reference_price_minor > 0),
    reference_currency text NOT NULL
        CHECK (reference_currency ~ '^[A-Z]{3}$'),
    donation_amount_minor bigint NOT NULL
        CHECK (donation_amount_minor > 0),
    donation_currency text NOT NULL DEFAULT 'EUR'
        CHECK (donation_currency = 'EUR'),
    pricing_source text,
    price_verified_at timestamptz,
    active boolean NOT NULL DEFAULT false,
    available_for_random boolean NOT NULL DEFAULT false,
    valid_from timestamptz NOT NULL DEFAULT now(),
    valid_until timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (
        valid_until IS NULL
        OR valid_until > valid_from
    ),
    CHECK (
        NOT active
        OR (
            price_verified_at IS NOT NULL
            AND pricing_source IS NOT NULL
        )
    )
);

CREATE UNIQUE INDEX catalog_one_active_offer
ON library.catalog_offers (edition_id)
WHERE active;

CREATE INDEX authors_display_name_idx
ON library.authors (display_name);

CREATE INDEX works_title_idx
ON library.works (title);

CREATE INDEX editions_work_idx
ON library.editions (work_id);

CREATE INDEX work_authors_author_idx
ON library.work_authors (author_id);

CREATE INDEX work_categories_category_idx
ON library.work_categories (category_id);

CREATE INDEX catalog_active_idx
ON library.catalog_offers (active);

CREATE FUNCTION library.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'authors',
        'publishers',
        'works',
        'editions'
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
END;
$$;

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'authors',
        'publishers',
        'works',
        'work_authors',
        'categories',
        'work_categories',
        'editions',
        'metadata_sources',
        'edition_source_records',
        'catalog_offers'
    ]
    LOOP
        EXECUTE format(
            'ALTER TABLE library.%I
             ENABLE ROW LEVEL SECURITY',
            t
        );

        EXECUTE format(
            'ALTER TABLE library.%I
             FORCE ROW LEVEL SECURITY',
            t
        );

        EXECUTE format(
            'REVOKE ALL ON library.%I
             FROM PUBLIC, anon, authenticated',
            t
        );
    END LOOP;
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA library
FROM PUBLIC, anon, authenticated;

INSERT INTO library.categories
(slug, name_es, name_bg, name_en)
VALUES
('novel', 'Novela', 'Роман', 'Novel'),
('poetry', 'Poesía', 'Поезия', 'Poetry'),
('essay', 'Ensayo', 'Есеистика', 'Essay'),
('history', 'Historia', 'История', 'History'),
('art', 'Arte', 'Изкуство', 'Art'),
('children', 'Literatura infantil',
 'Детска литература', 'Children’s literature'),
('short-stories', 'Cuento', 'Разкази', 'Short stories'),
('biography', 'Biografía', 'Биография', 'Biography'),
('philosophy', 'Filosofía', 'Философия', 'Philosophy'),
('culture', 'Cultura mexicana',
 'Мексиканска култура', 'Mexican culture');

COMMIT;
