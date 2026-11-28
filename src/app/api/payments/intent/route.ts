import { NextResponse } from "next/server";
import {
  registerDonation,
  registerPaymentIntent,
  findRegisteredPaymentIntent,
} from "@/lib/payments/database";
import { getTestStripe } from "@/lib/payments/stripe";
import { checkoutSchema } from
  "@/lib/payments/checkout-schema";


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
    const result = checkoutSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "INVALID_DONATION" },
        { status: 400, headers }
      );
    }

    const data = result.data.donation;
    const stripe = getTestStripe();

    const registered = await registerDonation(result.data);

    const previousIntent =
      await findRegisteredPaymentIntent(
        registered.donationId
      );

    if (
      previousIntent &&
      previousIntent.status !== "pending"
    ) {
      throw new Error("PAYMENT_NOT_PENDING");
    }

    const intent = previousIntent
      ? await stripe.paymentIntents.retrieve(
          previousIntent.provider_payment_intent_id
        )
      : await stripe.paymentIntents.create(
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
          donation_id: registered.donationId,
        },
      },
      {
        idempotencyKey: `bmb-test-${data.requestId}`,
      }
    );

    if (
      intent.livemode ||
      intent.status === "succeeded" ||
      intent.status === "canceled" ||
      intent.status === "processing" ||
      intent.status === "requires_capture" ||
      intent.metadata.project !==
        "biblioteca-mexicana-bulgaria" ||
      intent.metadata.environment !== "test" ||
      intent.metadata.donation_id !==
        registered.donationId ||
      intent.metadata.request_id !== data.requestId ||
      !intent.client_secret ||
      intent.amount !== data.amountMinor ||
      intent.currency !== data.currency.toLowerCase()
    ) {
      throw new Error("Invalid payment intent");
    }

    await registerPaymentIntent({
      donationId: registered.donationId,
      paymentIntentId: intent.id,
      amountMinor: data.amountMinor,
      currency: data.currency,
    });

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
