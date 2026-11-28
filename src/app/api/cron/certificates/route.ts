import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

import {
  recoverExpiredCertificateJobs,
  listPendingCertificateDonations,
} from "@/lib/certificates/database";

import {
  processCertificate,
} from "@/lib/certificates/processor";

import {
  isPaymentEnabled,
} from "@/lib/payments/environment";

export async function GET(request: Request) {
  const headers = {
    "Cache-Control": "no-store",
  };

  const secret = process.env.CRON_SECRET;
  const authorization =
    request.headers.get("authorization") || "";

  if (!secret || secret.length < 32) {
    return NextResponse.json(
      { error: "CRON_NOT_CONFIGURED" },
      { status: 503, headers }
    );
  }

  const expected = Buffer.from(`Bearer ${secret}`);
  const supplied = Buffer.from(authorization);

  if (
    expected.length !== supplied.length ||
    !timingSafeEqual(expected, supplied)
  ) {
    return NextResponse.json(
      { error: "UNAUTHORIZED" },
      { status: 401, headers }
    );
  }

  if (!isPaymentEnabled()) {
    return NextResponse.json(
      { skipped: true },
      { headers }
    );
  }

  try {
    const exhausted =
      await recoverExpiredCertificateJobs();

    const donations =
      await listPendingCertificateDonations();

    let processed = 0;
    let failed = 0;

    const started = Date.now();

    for (const donationId of donations) {
      if (Date.now() - started > 20000) break;

      try {
        const result =
          await processCertificate(donationId);

        processed += result.processed;
      } catch {
        failed++;
      }
    }

    return NextResponse.json(
      {
        candidates: donations.length,
        processed,
        failed,
        exhausted,
      },
      {
        status: failed || exhausted ? 503 : 200,
        headers,
      }
    );
  } catch {
    return NextResponse.json(
      { error: "CERTIFICATE_RECOVERY_FAILED" },
      { status: 503, headers }
    );
  }
}
