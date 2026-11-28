import "server-only";

import { Pool } from "pg";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { getPaymentEnvironment } from "./environment";

type FinancialRole =
  | "checkout"
  | "webhook"
  | "certificate";

const pools = new Map<string, Pool>();

export function getFinancialPool(
  role: FinancialRole
): Pool {
  const environment = getPaymentEnvironment();
  const poolId = `${environment}:${role}`;

  const existing = pools.get(poolId);

  if (existing) {
    return existing;
  }

  const prefix =
    environment === "live"
      ? `BMB_LIVE_${role.toUpperCase()}_DB`
      : role === "certificate"
        ? "BMB_CERTIFICATE_DB"
        : "BMB_PAYMENT_DB";

  function required(field: string): string {
    const value = process.env[`${prefix}_${field}`];

    if (!value) {
      throw new Error(
        `Missing financial configuration: ${prefix}_${field}`
      );
    }

    return value;
  }

  const user = required("USER");

  const expectedRole =
    environment === "live"
      ? `bmb_live_${role}`
      : role === "certificate"
        ? "bmb_certificate_backend"
        : "bmb_payment_backend";

  if (
    user.split(".")[0] !== expectedRole
  ) {
    throw new Error("Financial database role mismatch");
  }

  const port = Number(required("PORT"));

  if (!Number.isInteger(port) ||
      port < 1 || port > 65535) {
    throw new Error("Invalid financial database port");
  }

  const pool = new Pool({
    host: required("HOST"),
    port,
    database: required("NAME"),
    user,
    password: required("PASSWORD"),
    ssl: {
      rejectUnauthorized: true,
      ca: readFileSync(
        join(
          process.cwd(),
          "certs",
          "prod-ca-2021.crt"
        ),
        "utf8"
      ),
    },
    max: 1,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 10000,
    statement_timeout: 15000,
  });

  pools.set(poolId, pool);

  return pool;
}
