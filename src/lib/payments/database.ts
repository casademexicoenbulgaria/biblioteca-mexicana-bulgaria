import "server-only";
import { getFinancialPool } from "./financial-pool";
import { getPaymentEnvironment } from "./environment";
import type {
  DonationCheckoutRequest,
} from "./checkout-schema";

export async function registerDonation(
  checkout: DonationCheckoutRequest
) {
  const { donation, benefactor, termsVersion } = checkout;

  const identified = benefactor.recognition !== "anonymous";
  const name = identified ? benefactor.displayName : null;
  const email = identified ? benefactor.email : null;
  const publiclyRecognized = benefactor.recognition === "public";

  const client = await getFinancialPool("checkout").connect();

  try {
    await client.query("BEGIN");

    await client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [donation.requestId]
    );

    const existing = await client.query(
      `SELECT d.id, d.status, d.amount_minor,
              d.currency, d.certificate_language,
              d.payment_environment,
              d.recognition_mode, d.donor_name_snapshot,
              d.donor_email_snapshot, d.terms_version,
              r.donor_type, i.isbn_snapshot
       FROM library.donations d
       LEFT JOIN library.donors r ON r.id = d.donor_id
       LEFT JOIN library.donation_items i ON i.donation_id = d.id
       WHERE d.id = $1`,
      [donation.requestId]
    );

    const donorType = identified
      ? benefactor.type === "person"
        ? "individual"
        : benefactor.type
      : null;

    if (existing.rowCount) {
      const row = existing.rows[0];

      if (
        Number(row.amount_minor) !== donation.amountMinor ||
        row.currency !== donation.currency ||
        row.certificate_language !== donation.language ||
        row.recognition_mode !== benefactor.recognition ||
        row.donor_name_snapshot !== name ||
        row.donor_email_snapshot !== email ||
        row.donor_type !== donorType ||
        row.terms_version !== termsVersion ||
        row.isbn_snapshot !== (donation.preferredIsbn ?? null) ||
        row.payment_environment !== getPaymentEnvironment() ||
        row.status !== "pending_payment"
      ) {
        throw new Error("DONATION_REQUEST_CONFLICT");
      }

      await client.query("COMMIT");

      return {
        donationId: row.id as string,
        created: false,
      };
    }

    await client.query(
      "SELECT pg_advisory_xact_lock(42681, 31)"
    );

    const frequency = await client.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (
                WHERE lower(donor_email_snapshot) = lower($1)
              )::int AS individual
       FROM library.donations
       WHERE payment_environment = $2
         AND created_at >= now() - interval '1 hour'`,
      [email, getPaymentEnvironment()]
    );

    if (
      Number(frequency.rows[0].total) >= 120 ||
      (identified &&
       Number(frequency.rows[0].individual) >= 5)
    ) {
      throw new Error("DONATION_RATE_LIMIT");
    }

    let donorId: string | null = null;

    if (identified) {
      const donor = await client.query(
        `INSERT INTO library.donors (
           full_name, email, donor_type, preferred_language, payment_environment)
         VALUES ($1, $2, $3, $4, '${getPaymentEnvironment()}')
         RETURNING id`,
        [name, email, donorType, donation.language]
      );

      donorId = donor.rows[0].id;
    }

    await client.query(
      `INSERT INTO library.donations (
         id,
         donor_id,
         donation_mode,
         amount_minor,
         currency,
         donor_name_snapshot,
         donor_email_snapshot,
         certificate_language,
         recognition_mode,
         public_recognition,
         recognition_name,
         recognition_consent_at,
         terms_version,
         terms_accepted_at,
         payment_environment
       )
       VALUES (
         $1, $2, 'free_contribution', $3, $4,
         $5, $6, $7, $8, $9, $10,
         CASE WHEN $9::boolean THEN now() ELSE NULL END,
         $11, now(), '${getPaymentEnvironment()}'
       )`,
      [
        donation.requestId,
        donorId,
        donation.amountMinor,
        donation.currency,
        name,
        email,
        donation.language,
        benefactor.recognition,
        publiclyRecognized,
        publiclyRecognized ? name : null,
        termsVersion,
      ]
    );

    await client.query(
      `INSERT INTO library.donation_items (
         donation_id,
         item_type,
         title_snapshot,
         isbn_snapshot,
         quantity,
         unit_amount_minor,
         currency
       )
       VALUES (
         $1,
         'free_contribution',
         'Biblioteca Mexicana en Bulgaria',
         $4, 1, $2, $3
       )`,
      [
        donation.requestId,
        donation.amountMinor,
        donation.currency,
        donation.preferredIsbn ?? null,
      ]
    );

    await client.query(
      `UPDATE library.donations
       SET status = 'pending_payment'
       WHERE id = $1`,
      [donation.requestId]
    );

    await client.query("COMMIT");

    return {
      donationId: donation.requestId,
      created: true,
    };

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}


export async function registerPaymentIntent(input: {
  donationId: string;
  paymentIntentId: string;
  amountMinor: number;
  currency: "EUR" | "MXN";
}) {
  const client = await getFinancialPool("checkout").connect();

  try {
    await client.query("BEGIN");

    const donation = await client.query(
      `SELECT id, amount_minor, currency,
              status, payment_environment
       FROM library.donations
       WHERE id = $1
       FOR UPDATE`,
      [input.donationId]
    );

    const row = donation.rows[0];

    if (
      !row ||
      row.status !== "pending_payment" ||
      row.payment_environment !== getPaymentEnvironment() ||
      Number(row.amount_minor) !== input.amountMinor ||
      row.currency !== input.currency
    ) {
      throw new Error("PAYMENT_DONATION_MISMATCH");
    }

    await client.query(
      `INSERT INTO library.payments (
         donation_id,
         provider,
         environment,
         provider_payment_intent_id,
         status,
         amount_minor,
         currency
       )
       VALUES (
         $1, 'stripe', '${getPaymentEnvironment()}', $2,
         'pending', $3, $4
       )
       ON CONFLICT (
         provider,
         environment,
         provider_payment_intent_id
       ) DO NOTHING`,
      [
        input.donationId,
        input.paymentIntentId,
        input.amountMinor,
        input.currency,
      ]
    );

    const payment = await client.query(
      `SELECT donation_id, amount_minor, currency
       FROM library.payments
       WHERE provider = 'stripe'
         AND environment = '${getPaymentEnvironment()}'
         AND provider_payment_intent_id = $1`,
      [input.paymentIntentId]
    );

    const registered = payment.rows[0];

    if (
      !registered ||
      registered.donation_id !== input.donationId ||
      Number(registered.amount_minor) !== input.amountMinor ||
      registered.currency !== input.currency
    ) {
      throw new Error("PAYMENT_REFERENCE_CONFLICT");
    }

    await client.query("COMMIT");

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function confirmPayment(input: {
  eventId: string;
  paymentIntentId: string;
  donationId: string;
  amountMinor: number;
  currency: "EUR" | "MXN";
  payloadHash: string;
}) {
  const client = await getFinancialPool("webhook").connect();

  try {
    await client.query("BEGIN");

    await client.query(
      `SELECT pg_advisory_xact_lock(
         hashtextextended($1, 0)
       )`,
      [input.donationId]
    );

    const registeredEvent = await client.query(
      `INSERT INTO library.payment_events (
         provider,
         environment,
         provider_event_id,
         event_type,
         provider_object_id,
         payload_sha256,
         signature_verified_at
       )
       VALUES (
         'stripe', '${getPaymentEnvironment()}', $1,
         'payment_intent.succeeded',
         $2, $3, now()
       )
       ON CONFLICT (
         provider,
         environment,
         provider_event_id
       ) DO NOTHING
       RETURNING id`,
      [
        input.eventId,
        input.paymentIntentId,
        input.payloadHash,
      ]
    );

    if (!registeredEvent.rowCount) {
      const previous = await client.query(
        `SELECT processing_status,
                provider_object_id,
                event_type
         FROM library.payment_events
         WHERE provider = 'stripe'
           AND environment = '${getPaymentEnvironment()}'
           AND provider_event_id = $1`,
        [input.eventId]
      );

      const event = previous.rows[0];

      if (
        !event ||
        event.processing_status !== "processed" ||
        event.provider_object_id !== input.paymentIntentId ||
        event.event_type !== "payment_intent.succeeded"
      ) {
        throw new Error("PAYMENT_EVENT_CONFLICT");
      }

      await client.query("COMMIT");
      return { duplicate: true };
    }

    const payment = await client.query(
      `SELECT p.id,
              p.donation_id,
              p.amount_minor,
              p.currency,
              p.status AS payment_status,
              d.status AS donation_status,
              d.amount_minor AS donation_amount,
              d.currency AS donation_currency,
              d.payment_environment
       FROM library.payments p
       JOIN library.donations d
         ON d.id = p.donation_id
       WHERE p.provider = 'stripe'
         AND p.environment = '${getPaymentEnvironment()}'
         AND p.provider_payment_intent_id = $1
       `,
      [input.paymentIntentId]
    );

    const row = payment.rows[0];

    if (
      !row ||
      row.donation_id !== input.donationId ||
      row.payment_environment !== getPaymentEnvironment() ||
      Number(row.amount_minor) !== input.amountMinor ||
      Number(row.donation_amount) !== input.amountMinor ||
        row.donation_currency !== input.currency ||
      row.currency !== input.currency
    ) {
      throw new Error("CONFIRMED_PAYMENT_MISMATCH");
    }

    if (
      row.payment_status === "pending" &&
      row.donation_status === "pending_payment"
    ) {
      const paymentUpdate = await client.query(
`UPDATE library.payments
         SET status = 'succeeded',
             confirmed_at = now()
         WHERE id = $1
           AND status = 'pending'`,
        [row.id]
      );

      if (paymentUpdate.rowCount !== 1) {
        throw new Error("PAYMENT_UPDATE_CONFLICT");
      }

      const donationUpdate = await client.query(
`UPDATE library.donations
         SET status = 'paid',
             paid_at = now()
         WHERE id = $1
           AND status = 'pending_payment'`,
        [input.donationId]
      );

      if (donationUpdate.rowCount !== 1) {
        throw new Error("DONATION_UPDATE_CONFLICT");
      }

    } else if (
      row.payment_status !== "succeeded" ||
      row.donation_status !== "paid"
    ) {
      throw new Error("INVALID_PAYMENT_TRANSITION");
    }

    await client.query(
      `UPDATE library.payment_events
       SET processing_status = 'processed',
           processed_at = now(),
           attempt_count = attempt_count + 1
       WHERE id = $1`,
      [registeredEvent.rows[0].id]
    );

    await client.query("COMMIT");

    return { duplicate: false };

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function findRegisteredPaymentIntent(
  donationId: string
) {
  const result = await getFinancialPool("checkout").query(
    `SELECT
       provider_payment_intent_id,
       status,
       amount_minor,
       currency
     FROM library.payments
     WHERE donation_id = $1
       AND provider = 'stripe'
       AND environment = '${getPaymentEnvironment()}'
       AND provider_payment_intent_id IS NOT NULL`,
    [donationId]
  );

  if (result.rows.length > 1) {
    throw new Error("MULTIPLE_PAYMENT_REFERENCES");
  }

  return result.rows[0] ?? null;
}
