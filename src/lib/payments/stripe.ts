import "server-only";
import Stripe from "stripe";

export function getTestStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  const mode = process.env.STRIPE_PAYMENT_MODE;

  if (mode !== "test" || !key?.startsWith("sk_test_")) {
    throw new Error("Stripe test mode required");
  }

  return new Stripe(key, {
    maxNetworkRetries: 2,
    timeout: 15000,
  });
}
