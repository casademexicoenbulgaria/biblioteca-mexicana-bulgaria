import {
  processCertificate,
} from "@/lib/certificates/processor";
import {
  confirmTestPayment,
} from "@/lib/payments/database";
import { NextResponse } from "next/server";
import { getTestStripe } from "@/lib/payments/stripe";
import { createHash } from "node:crypto";

export async function POST(request: Request) {
  const headers = {
    "Cache-Control": "no-store",
  };

  if (
    process.env.STRIPE_PAYMENT_MODE !== "test" ||
    process.env.NODE_ENV === "production"
  ) {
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

  const body = await request.text();

  if (Buffer.byteLength(body, "utf8") > 262144) {
    return NextResponse.json(
      { error: "PAYLOAD_TOO_LARGE" },
      { status: 413, headers }
    );
  }

  const stripe = getTestStripe();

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

  if (event.livemode) {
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
    intent.livemode ||
    intent.status !== "succeeded" ||
    intent.metadata.environment !== "test" ||
    !intent.metadata.donation_id ||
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
    const result = await confirmTestPayment({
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
