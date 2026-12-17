import { findPreferredBook } from "@/lib/payments/preferred-book";
import { timingSafeEqual } from "node:crypto";
import {
  verifyTurnstile,
} from "@/lib/contact/turnstile";
import {
  readLimitedBody,
  PayloadTooLarge,
} from "@/lib/payments/request-body";
import { NextResponse } from "next/server";
import {
  registerDonation,
  registerPaymentIntent,
  findRegisteredPaymentIntent,
} from "@/lib/payments/database";
import { getStripe } from "@/lib/payments/stripe";
import { getPaymentEnvironment } from "@/lib/payments/environment";
import { checkoutSchema } from
  "@/lib/payments/checkout-schema";


export async function POST(request: Request) {
  const headers = {
    "Cache-Control": "no-store",
  };

  let environment: "test" | "live";

  try {
    environment = getPaymentEnvironment();
  } catch {
    return NextResponse.json(
      { error: "PAYMENTS_DISABLED" },
      { status: 503, headers }
    );
  }

  if (
    environment === "live" &&
    process.env.NEXT_PUBLIC_BMB_DONATIONS_ENABLED !== "true"
  ) {
    const secret = process.env.BMB_PAYMENT_PREVIEW_SECRET ?? "";

    const cookie = (request.headers.get("cookie") ?? "")
      .split(";")
      .map(value => value.trim())
      .find(value => value.startsWith("bmb_payment_preview="))
      ?.slice("bmb_payment_preview=".length) ?? "";

    if (
      !/^[a-f0-9]{64}$/.test(secret) ||
      !/^[a-f0-9]{64}$/.test(cookie) ||
      !timingSafeEqual(
        Buffer.from(secret),
        Buffer.from(cookie)
      )
    ) {
      return NextResponse.json(
        { error: "DONATIONS_NOT_PUBLIC" },
        { status: 403, headers }
      );
    }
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
    if (
      request.headers.get("content-type")
        ?.split(";")[0].trim().toLowerCase()
        !== "application/json"
    ) {
      return NextResponse.json(
        { error: "INVALID_CONTENT_TYPE" },
        { status: 415, headers }
      );
    }

    let body: unknown;

    try {
      body = JSON.parse(
        await readLimitedBody(request, 16384)
      );
    } catch (error) {
      return NextResponse.json(
        { error: "INVALID_REQUEST_BODY" },
        {
          status: error instanceof PayloadTooLarge
            ? 413 : 400,
          headers,
        }
      );
    }
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { error: "INVALID_DONATION" },
        { status: 400, headers }
      );
    }

    const {
      turnstileToken,
      ...checkoutBody
    } = body as Record<string, unknown>;

    const result = checkoutSchema.safeParse(checkoutBody);

    if (!result.success) {
      return NextResponse.json(
        { error: "INVALID_DONATION" },
        { status: 400, headers }
      );
    }

    if (
      typeof turnstileToken !== "string" ||
      !await verifyTurnstile(turnstileToken, "donation")
    ) {
      return NextResponse.json(
        { error: "SECURITY_VERIFICATION_FAILED" },
        { status: 403, headers }
      );
    }

    const data = result.data.donation;
    if (data.preferredIsbn && !(await findPreferredBook(data.preferredIsbn))) {
      return NextResponse.json({ error: "EDITION_NOT_AVAILABLE" }, { status: 400, headers });
    }
    const stripe = getStripe();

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
          environment === "test"
            ? "Biblioteca Mexicana en Bulgaria - TEST"
            : "Biblioteca Mexicana en Bulgaria",
        metadata: {
          project: "biblioteca-mexicana-bulgaria",
          donation_mode: "free_contribution",
          ...(data.preferredIsbn ? { preferred_isbn: data.preferredIsbn } : {}),
          language: data.language,
          environment,
          request_id: data.requestId,
          donation_id: registered.donationId,
        },
      },
      {
        idempotencyKey: `bmb-${environment}-${data.requestId}`,
      }
    );

    if (
      intent.livemode !== (environment === "live") ||
      intent.status === "succeeded" ||
      intent.status === "canceled" ||
      intent.status === "processing" ||
      intent.status === "requires_capture" ||
      intent.metadata.project !==
        "biblioteca-mexicana-bulgaria" ||
      intent.metadata.environment !== environment ||
      intent.metadata.donation_id !==
        registered.donationId ||
      intent.metadata.request_id !== data.requestId ||
      (intent.metadata.preferred_isbn || undefined) !== data.preferredIsbn ||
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

  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "DONATION_RATE_LIMIT"
    ) {
      return NextResponse.json(
        { error: "DONATION_RATE_LIMIT" },
        { status: 429, headers }
      );
    }

    return NextResponse.json(
      { error: "PAYMENT_INITIALIZATION_FAILED" },
      { status: 500, headers }
    );
  }
}
