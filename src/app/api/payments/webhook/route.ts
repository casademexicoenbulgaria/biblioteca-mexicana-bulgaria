import {
  readLimitedBody,
  PayloadTooLarge,
} from "@/lib/payments/request-body";
import {
  processCertificate,
} from "@/lib/certificates/processor";
import {
  confirmPayment,
} from "@/lib/payments/database";
import { NextResponse } from "next/server";
import { getStripe } from "@/lib/payments/stripe";
import { getPaymentEnvironment } from "@/lib/payments/environment";
import { createHash } from "node:crypto";

export async function POST(request: Request) {
  const headers = {
    "Cache-Control": "no-store",
  };

  let environment: "test" | "live";

  try {
    environment = getPaymentEnvironment();
  } catch {
    return NextResponse.json(
      { error: "WEBHOOK_DISABLED" },
      { status: 503, headers }
    );
  }

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");

  if (!secret || !signature) {
    return NextResponse.json(
      { error: "MISSING_WEBHOOK_CONFIGURATION" },
      { status: 400, headers }
    );
  }

  let body: string;

  try {
    body = await readLimitedBody(request, 262144);
  } catch (error) {
    return NextResponse.json(
      { error: "INVALID_WEBHOOK_BODY" },
      {
        status: error instanceof PayloadTooLarge
          ? 413 : 400,
        headers,
      }
    );
  }

  const stripe = getStripe();

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      secret
    );
  } catch {
    return NextResponse.json(
      { error: "INVALID_SIGNATURE" },
      { status: 400, headers }
    );
  }

  if (event.livemode !== (environment === "live")) {
    return NextResponse.json(
      { error: "INVALID_ENVIRONMENT" },
      { status: 400, headers }
    );
  }

  if (event.type !== "payment_intent.succeeded") {
    return NextResponse.json(
      { received: true, ignored: true },
      { headers }
    );
  }

  const intent = event.data.object;

  if (
    intent.metadata.project !==
      "biblioteca-mexicana-bulgaria"
  ) {
    return NextResponse.json(
      { received: true, ignored: true },
      { headers }
    );
  }

  if (
    intent.livemode !== (environment === "live") ||
    intent.status !== "succeeded" ||
    intent.metadata.environment !== environment ||
    !intent.metadata.donation_id ||
    intent.metadata.request_id !== intent.metadata.donation_id ||
    intent.metadata.donation_mode !== "free_contribution" ||
    intent.amount_received !== intent.amount ||
    !["eur", "mxn"].includes(intent.currency)
  ) {
    return NextResponse.json(
      { error: "INVALID_PAYMENT_CONFIRMATION" },
      { status: 400, headers }
    );
  }

  const payloadHash = createHash("sha256")
    .update(body, "utf8")
    .digest("hex");

  try {
    const result = await confirmPayment({
      eventId: event.id,
      paymentIntentId: intent.id,
      donationId: intent.metadata.donation_id,
      amountMinor: intent.amount_received,
      currency: intent.currency === "eur" ? "EUR" : "MXN",
      payloadHash,
    });

    const certificateResult =
      await processCertificate(
        intent.metadata.donation_id
      );

    return NextResponse.json(
      {
        received: true,
        duplicate: result.duplicate,
        certificateJobsProcessed:
          certificateResult.processed,
      },
      { headers }
    );

  } catch {
    return NextResponse.json(
      { error: "PAYMENT_PROCESSING_FAILED" },
      { status: 503, headers }
    );
  }
}
