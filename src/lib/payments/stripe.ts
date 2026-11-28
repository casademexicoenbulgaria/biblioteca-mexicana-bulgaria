import "server-only";
import Stripe from "stripe";

import {
  getPaymentEnvironment,
  requirePaymentEnvironment,
} from "./environment";

export function getStripe(): Stripe {
  const environment = getPaymentEnvironment();
  const key = process.env.STRIPE_SECRET_KEY;

  const prefix =
    environment === "live"
      ? "sk_live_"
      : "sk_test_";

  if (!key?.startsWith(prefix)) {
    throw new Error("Stripe credential environment mismatch");
  }

  return new Stripe(key);
}

export function getTestStripe(): Stripe {
  requirePaymentEnvironment("test");
  return getStripe();
}

export function getLiveStripe(): Stripe {
  requirePaymentEnvironment("live");
  return getStripe();
}
