import "server-only";
import { Pool } from "pg";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ContactRequest } from "./schema";

let pool: Pool | undefined;

function getPool(): Pool {
  if (pool) return pool;

  const required = [
    "BMB_CONTACT_DB_HOST",
    "BMB_CONTACT_DB_PORT",
    "BMB_CONTACT_DB_NAME",
    "BMB_CONTACT_DB_USER",
    "BMB_CONTACT_DB_PASSWORD",
  ];

  for (const key of required) {
    if (!process.env[key]) {
      throw new Error("CONTACT_DATABASE_NOT_CONFIGURED");
    }
  }

  pool = new Pool({
    host: process.env.BMB_CONTACT_DB_HOST,
    port: Number(process.env.BMB_CONTACT_DB_PORT),
    database: process.env.BMB_CONTACT_DB_NAME,
    user: process.env.BMB_CONTACT_DB_USER,
    password: process.env.BMB_CONTACT_DB_PASSWORD,
    ssl: {
      ca: readFileSync(
        join(process.cwd(), "certs", "prod-ca-2021.crt"),
        "utf8"
      ),
      rejectUnauthorized: true,
    },
    max: 1,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 10000,
    statement_timeout: 10000,
    application_name: "bmb-contact",
    allowExitOnIdle: true,
  });

  pool.on("error", () => {
    console.error("CONTACT_DATABASE_POOL_ERROR");
  });

  return pool;
}

export async function registerContact(
  contact: ContactRequest,
  privacyVersion: string
) {
  const reference =
    `BMB-${contact.requestId.toUpperCase()}`;

  const client = await getPool().connect();

  try {
    await client.query("BEGIN");

    await client.query(
      "SELECT pg_advisory_xact_lock($1, $2)",
      [20261128, 1505]
    );

    const limits = await client.query(
      `SELECT
         count(*) FILTER (
           WHERE lower(email) = lower($1)
         )::int AS email_count,
         count(*)::int AS global_count
       FROM library.contact_messages
       WHERE created_at > now() - interval '1 hour'`,
      [contact.email]
    );

    const usage = limits.rows[0];

    if (usage.email_count >= 5 ||
        usage.global_count >= 60) {
      await client.query("ROLLBACK");
      return {
        reference,
        created: false,
        limited: true,
      };
    }

    const result = await client.query(
      `INSERT INTO library.contact_messages (
        id,
        reference,
        full_name,
        email,
        language,
        topic,
        message,
        privacy_notice_version,
        privacy_acknowledged_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now())
      ON CONFLICT (id) DO NOTHING
      RETURNING reference`,
      [
        contact.requestId,
        reference,
        contact.name,
        contact.email,
        contact.language,
        contact.topic,
        contact.message,
        privacyVersion,
      ]
    );

    await client.query("COMMIT");

    return {
      reference,
      created: result.rowCount === 1,
      limited: false,
    };

  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function updateContactDelivery(
  requestId: string,
  notificationStatus: "pending" | "accepted" | "failed",
  confirmationStatus: "pending" | "accepted" | "failed",
  notificationId: string | null,
  confirmationId: string | null
) {
  const result = await getPool().query(
    `UPDATE library.contact_messages
     SET notification_status = $2,
         confirmation_status = $3,
         notification_provider_id = $4,
         confirmation_provider_id = $5
     WHERE id = $1`,
    [
      requestId,
      notificationStatus,
      confirmationStatus,
      notificationId,
      confirmationId,
    ]
  );

  if (result.rowCount !== 1) {
    throw new Error("CONTACT_RECORD_NOT_FOUND");
  }
}
