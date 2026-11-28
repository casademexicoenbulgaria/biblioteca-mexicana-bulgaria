import "server-only";

export type PaymentEnvironment = "test" | "live";

export function getPaymentEnvironment(): PaymentEnvironment {
  const mode = process.env.STRIPE_PAYMENT_MODE;

  if (
    mode === "test" &&
    process.env.NODE_ENV === "development"
  ) {
    return "test";
  }

  if (
    mode === "live" &&
    process.env.NODE_ENV === "production" &&
    process.env.VERCEL_ENV === "production" &&
    process.env.BMB_LIVE_PAYMENTS_ENABLED === "true" &&
    process.env.NEXT_PUBLIC_SITE_URL ===
      "https://bibliotecamexicana.org"
  ) {
    return "live";
  }

  throw new Error("Payment environment disabled");
}

export function requirePaymentEnvironment(
  expected: PaymentEnvironment
): void {
  if (getPaymentEnvironment() !== expected) {
    throw new Error("Payment environment mismatch");
  }
}

export function isPaymentEnabled(): boolean {
  try {
    getPaymentEnvironment();
    return true;
  } catch {
    return false;
  }
}
