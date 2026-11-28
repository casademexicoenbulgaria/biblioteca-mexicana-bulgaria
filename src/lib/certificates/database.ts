import "server-only";
import { getFinancialPool } from "../payments/financial-pool";
import { getPaymentEnvironment } from "../payments/environment";


export function getCertificatePool() {
  return getFinancialPool("certificate");
}

export async function archiveCertificate(input: {
  certificateId: string;
  jobId: string;
  lockToken: string;
  bytes: Buffer;
  sha256: string;
  size: number;
}) {
  const client = await getCertificatePool().connect();

  try {
    await client.query("BEGIN");

    const job = await client.query(
      `SELECT id
       FROM library.certificate_jobs
       WHERE id = $1
         AND certificate_id = $2
         AND lock_token = $3
         AND job_type = 'generate_and_archive'
       FOR UPDATE`,
      [
        input.jobId,
        input.certificateId,
        input.lockToken,
      ]
    );

    if (job.rowCount !== 1) {
      throw new Error("CERTIFICATE_JOB_LOCK_LOST");
    }

    const certificate = await client.query(
      `SELECT c.id, c.status
       FROM library.certificates c
       JOIN library.donations d
         ON d.id = c.donation_id
       WHERE c.id = $1
         AND d.payment_environment = '${getPaymentEnvironment()}'
         AND d.status = 'paid'
       FOR UPDATE OF c`,
      [input.certificateId]
    );

    if (
      certificate.rowCount !== 1 ||
      certificate.rows[0].status !== "generating"
    ) {
      throw new Error("CERTIFICATE_NOT_READY");
    }

    await client.query(
      `INSERT INTO library.certificate_documents (
         certificate_id,
         document_bytes,
         document_sha256,
         document_size_bytes
       )
       VALUES ($1, $2, $3, $4)`,
      [
        input.certificateId,
        input.bytes,
        input.sha256,
        input.size,
      ]
    );

    const archived = await client.query(
      `UPDATE library.certificates
       SET status = 'archived',
           storage_path = $2,
           document_sha256 = $3,
           document_size_bytes = $4,
           issued_at = now(),
           archived_at = now()
       WHERE id = $1
         AND status = 'generating'`,
      [
        input.certificateId,
        `database/${input.certificateId}.pdf`,
        input.sha256,
        input.size,
      ]
    );

    if (archived.rowCount !== 1) {
      throw new Error("CERTIFICATE_ARCHIVE_FAILED");
    }

    await client.query("COMMIT");

    return {
      archived: true,
      certificateId: input.certificateId,
    };

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function claimCertificateJob(
  donationId: string
) {
  const client = await getCertificatePool().connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT
         j.id AS job_id,
         j.job_type,
         j.attempts,
         j.max_attempts,
         c.id AS certificate_id,
         c.status AS certificate_status,
         c.folio,
         c.beneficiary_name,
         c.beneficiary_email,
         c.language,
         c.donation_paid_at
       FROM library.certificate_jobs j
       JOIN library.certificates c
         ON c.id = j.certificate_id
       JOIN library.donations d
         ON d.id = c.donation_id
       WHERE d.id = $1
         AND d.payment_environment = '${getPaymentEnvironment()}'
         AND d.status = 'paid'
         AND j.attempts < j.max_attempts
         AND (
           (
             j.status IN ('pending', 'failed')
             AND j.next_attempt_at <= now()
           )
           OR (
             j.status = 'processing'
             AND j.locked_at < now() - interval '15 minutes'
           )
         )
         AND (
           (
             j.job_type = 'generate_and_archive'
             AND c.status IN (
               'pending', 'generating', 'failed', 'archived'
             )
           )
           OR (
             j.job_type = 'send_email'
             AND c.status = 'archived'
           )
         )
       ORDER BY j.created_at
       LIMIT 1
       FOR UPDATE OF j, c SKIP LOCKED`,
      [donationId]
    );

    if (!result.rowCount) {
      await client.query("COMMIT");
      return null;
    }

    const job = result.rows[0];

    const claimed = await client.query(
      `UPDATE library.certificate_jobs
       SET status = 'processing',
           attempts = attempts + 1,
           locked_at = now(),
           lock_token = gen_random_uuid(),
           last_error = NULL
       WHERE id = $1
       RETURNING lock_token`,
      [job.job_id]
    );

    if (
      job.job_type === "generate_and_archive" &&
      ["pending", "failed"].includes(
        job.certificate_status
      )
    ) {
      await client.query(
        `UPDATE library.certificates
         SET status = 'generating'
         WHERE id = $1`,
        [job.certificate_id]
      );
    }

    await client.query("COMMIT");

    return {
      ...job,
      lockToken: claimed.rows[0].lock_token as string,
    };

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function completeCertificateJob(
  jobId: string,
  lockToken: string
) {
  const result = await getCertificatePool().query(
    `UPDATE library.certificate_jobs
     SET status = 'completed',
         completed_at = now(),
         locked_at = NULL,
         lock_token = NULL,
         last_error = NULL
     WHERE id = $1
       AND lock_token = $2
       AND status = 'processing'`,
    [jobId, lockToken]
  );

  if (result.rowCount !== 1) {
    throw new Error("CERTIFICATE_JOB_LOCK_LOST");
  }
}

export async function failCertificateJob(
  jobId: string,
  lockToken: string
) {
  const result = await getCertificatePool().query(
    `UPDATE library.certificate_jobs
     SET status = CASE
           WHEN attempts >= max_attempts
           THEN 'dead_letter'
           ELSE 'failed'
         END,
         next_attempt_at = now() + interval '2 minutes',
         locked_at = NULL,
         lock_token = NULL,
         last_error = 'CERTIFICATE_PROCESSING_FAILED'
     WHERE id = $1
       AND lock_token = $2
       AND status = 'processing'`,
    [jobId, lockToken]
  );

  if (result.rowCount !== 1) {
    throw new Error("CERTIFICATE_JOB_LOCK_LOST");
  }
}

export async function getCertificateDelivery(input: {
  certificateId: string;
  jobId: string;
  lockToken: string;
}) {
  const result = await getCertificatePool().query(
    `SELECT
       c.folio,
       c.beneficiary_name,
       c.language,
       a.document_bytes,
       a.document_sha256,
       e.id AS delivery_id,
       e.recipient_email,
       e.idempotency_key,
       e.status AS delivery_status
     FROM library.certificates c
     JOIN library.certificate_documents a
       ON a.certificate_id = c.id
     JOIN library.certificate_deliveries e
       ON e.certificate_id = c.id
     JOIN library.certificate_jobs j
       ON j.certificate_id = c.id
     JOIN library.donations d
       ON d.id = c.donation_id
     WHERE c.id = $1
       AND j.id = $2
       AND j.lock_token = $3
       AND j.status = 'processing'
       AND j.job_type = 'send_email'
       AND e.delivery_type = 'automatic'
       AND c.status = 'archived'
       AND d.status = 'paid'
       AND d.payment_environment = '${getPaymentEnvironment()}'`,
    [
      input.certificateId,
      input.jobId,
      input.lockToken,
    ]
  );

  if (result.rowCount !== 1) {
    throw new Error("CERTIFICATE_DELIVERY_NOT_READY");
  }

  return result.rows[0];
}

export async function acceptCertificateDelivery(input: {
  deliveryId: string;
  jobId: string;
  lockToken: string;
  providerMessageId: string;
}) {
  const client = await getCertificatePool().connect();

  try {
    await client.query("BEGIN");

    const job = await client.query(
      `SELECT certificate_id
       FROM library.certificate_jobs
       WHERE id = $1
         AND lock_token = $2
         AND status = 'processing'
         AND job_type = 'send_email'
       FOR UPDATE`,
      [input.jobId, input.lockToken]
    );

    if (job.rowCount !== 1) {
      throw new Error("CERTIFICATE_JOB_LOCK_LOST");
    }

    const delivery = await client.query(
      `UPDATE library.certificate_deliveries
       SET status = 'accepted',
           provider_message_id = $3,
           accepted_at = now(),
           last_error = NULL
       WHERE id = $1
         AND certificate_id = $2
         AND status IN (
           'pending', 'sending', 'failed'
         )`,
      [
        input.deliveryId,
        job.rows[0].certificate_id,
        input.providerMessageId,
      ]
    );

    if (delivery.rowCount !== 1) {
      throw new Error("CERTIFICATE_DELIVERY_UPDATE_FAILED");
    }

    await client.query(
      `UPDATE library.certificate_jobs
       SET status = 'completed',
           completed_at = now(),
           locked_at = NULL,
           lock_token = NULL,
           last_error = NULL
       WHERE id = $1
         AND lock_token = $2`,
      [input.jobId, input.lockToken]
    );

    await client.query("COMMIT");

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function recoverExpiredCertificateJobs() {
  const result = await getCertificatePool().query(
    `UPDATE library.certificate_jobs j
     SET status = 'dead_letter',
         locked_at = NULL,
         lock_token = NULL,
         last_error = 'CERTIFICATE_ATTEMPTS_EXHAUSTED'
     FROM library.certificates c
     JOIN library.donations d
       ON d.id = c.donation_id
     WHERE j.certificate_id = c.id
       AND d.payment_environment = $1
       AND d.status = 'paid'
       AND j.status = 'processing'
       AND j.attempts >= j.max_attempts
       AND j.locked_at < now() - interval '15 minutes'`,
    [getPaymentEnvironment()]
  );

  return result.rowCount ?? 0;
}

export async function listPendingCertificateDonations() {
  const result = await getCertificatePool().query(
    `SELECT DISTINCT d.id AS donation_id
     FROM library.certificate_jobs j
     JOIN library.certificates c
       ON c.id = j.certificate_id
     JOIN library.donations d
       ON d.id = c.donation_id
     WHERE d.payment_environment = $1
       AND d.status = 'paid'
       AND j.attempts < j.max_attempts
       AND (
         (
           j.status IN ('pending', 'failed')
           AND j.next_attempt_at <= now()
         )
         OR (
           j.status = 'processing'
           AND j.locked_at < now() - interval '15 minutes'
         )
       )
     ORDER BY d.id
     LIMIT 10`,
    [getPaymentEnvironment()]
  );

  return result.rows.map(
    row => row.donation_id as string
  );
}
