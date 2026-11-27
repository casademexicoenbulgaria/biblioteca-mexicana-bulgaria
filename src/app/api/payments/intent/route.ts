import { NextResponse } from "next/server";
import { getTestStripe } from "@/lib/payments/stripe";
import { donationSchema } from
  "@/lib/payments/donation-schema";


export async function POST(request: Request) {
  const headers = {
    "Cache-Control": "no-store",
  };

  if (
    process.env.STRIPE_PAYMENT_MODE !== "test" ||
    process.env.NODE_ENV === "production"
  ) {
    return NextResponse.json(
      { error: "PAYMENTS_DISABLED" },
      { status: 503, headers }
    );
  }

  const allowedOrigin = process.env.NEXT_PUBLIC_SITE_URL;

  const allowedOrigins = new Set(
    allowedOrigin ? [allowedOrigin] : []
  );

  if (
    process.env.NODE_ENV === "development" &&
    process.env.STRIPE_PAYMENT_MODE === "test"
  ) {
    allowedOrigins.add("https://localhost:3000");
    allowedOrigins.add("http://localhost:3000");
  }

  const receivedOrigin = request.headers.get("origin");

  if (
    !allowedOrigin ||
    !receivedOrigin ||
    !allowedOrigins.has(receivedOrigin)
  ) {
    return NextResponse.json(
      {
        error: "INVALID_ORIGIN",
        ...(process.env.NODE_ENV === "development"
          ? {
              receivedOrigin: request.headers.get("origin"),
              expectedOrigin: allowedOrigin,
            }
          : {}),
      },
      { status: 403, headers }
    );
  }

  try {
    const body = await request.json();
    const result = donationSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "INVALID_DONATION" },
        { status: 400, headers }
      );
    }

    const data = result.data;
    const stripe = getTestStripe();

    const intent = await stripe.paymentIntents.create(
      {
        amount: data.amountMinor,
        currency: data.currency.toLowerCase(),
        description:
          "Biblioteca Mexicana en Bulgaria - TEST",
        metadata: {
          project: "biblioteca-mexicana-bulgaria",
          donation_mode: "free_contribution",
          language: data.language,
          environment: "test",
          request_id: data.requestId,
        },
      },
      {
        idempotencyKey: `bmb-test-${data.requestId}`,
      }
    );

    if (intent.livemode || !intent.client_secret) {
      throw new Error("Invalid payment intent");
    }

    return NextResponse.json(
      {
        clientSecret: intent.client_secret,
        paymentIntentId: intent.id,
        amountMinor: intent.amount,
        currency: intent.currency,
      },
      { headers }
    );

  } catch {
    return NextResponse.json(
      { error: "PAYMENT_INITIALIZATION_FAILED" },
      { status: 500, headers }
    );
  }
}
