
CREATE TABLE library.certificate_documents (
    certificate_id uuid PRIMARY KEY
        REFERENCES library.certificates(id),

    document_bytes bytea NOT NULL,

    document_sha256 text NOT NULL
        CHECK (document_sha256 ~ '^[a-f0-9]{64}$'),

    document_size_bytes bigint NOT NULL,

    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT certificate_document_size_check
        CHECK (
            document_size_bytes = octet_length(document_bytes)
            AND document_size_bytes BETWEEN 1 AND 5242880
        ),

    CONSTRAINT certificate_document_hash_check
        CHECK (
            document_sha256 =
                encode(sha256(document_bytes), 'hex')
        )
);

ALTER TABLE library.certificate_documents
ENABLE ROW LEVEL SECURITY;

ALTER TABLE library.certificate_documents
FORCE ROW LEVEL SECURITY;

REVOKE ALL ON library.certificate_documents
FROM PUBLIC;

GRANT SELECT, INSERT
ON library.certificate_documents
TO bmb_certificate_backend;

CREATE POLICY certificate_document_read
ON library.certificate_documents
FOR SELECT
TO bmb_certificate_backend
USING (
    EXISTS (
        SELECT 1
        FROM library.certificates c
        JOIN library.donations d
          ON d.id = c.donation_id
        WHERE c.id = certificate_id
          AND d.payment_environment = 'test'
    )
);

CREATE POLICY certificate_document_insert
ON library.certificate_documents
FOR INSERT
TO bmb_certificate_backend
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM library.certificates c
        JOIN library.donations d
          ON d.id = c.donation_id
        WHERE c.id = certificate_id
          AND c.status = 'generating'
          AND d.payment_environment = 'test'
          AND d.status = 'paid'
    )
);
