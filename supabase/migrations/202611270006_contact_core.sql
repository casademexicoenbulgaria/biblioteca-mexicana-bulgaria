BEGIN;

CREATE TABLE library.contact_messages (
    id uuid PRIMARY KEY,
    reference text NOT NULL UNIQUE,

    full_name text NOT NULL
        CHECK (char_length(full_name) BETWEEN 2 AND 150),

    email text NOT NULL
        CHECK (char_length(email) BETWEEN 3 AND 254),

    language text NOT NULL
        CHECK (language IN ('es', 'en', 'bg')),

    topic text NOT NULL
        CHECK (topic IN (
            'general',
            'donations',
            'authors',
            'publishers',
            'collaboration',
            'sponsorship',
            'other'
        )),

    message text NOT NULL
        CHECK (char_length(message) BETWEEN 10 AND 4000),

    privacy_notice_version text NOT NULL,
    privacy_acknowledged_at timestamptz NOT NULL,

    status text NOT NULL DEFAULT 'received'
        CHECK (status IN (
            'received',
            'under_review',
            'answered',
            'closed',
            'spam'
        )),

    notification_status text NOT NULL DEFAULT 'pending'
        CHECK (notification_status IN (
            'pending',
            'accepted',
            'failed'
        )),

    confirmation_status text NOT NULL DEFAULT 'pending'
        CHECK (confirmation_status IN (
            'pending',
            'accepted',
            'failed'
        )),

    notification_provider_id text,
    confirmation_provider_id text,

    created_at timestamptz NOT NULL DEFAULT now(),
    answered_at timestamptz
);

CREATE INDEX contact_messages_created_idx
    ON library.contact_messages (created_at DESC);

CREATE INDEX contact_messages_status_idx
    ON library.contact_messages (status, created_at DESC);

ALTER TABLE library.contact_messages
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE library.contact_messages
    FORCE ROW LEVEL SECURITY;

REVOKE ALL ON library.contact_messages
    FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE
    ON library.contact_messages
    TO service_role;

COMMIT;
