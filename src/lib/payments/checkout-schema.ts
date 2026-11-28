import { z } from "zod";
import { donationSchema } from "./donation-schema";
import { benefactorSchema } from "@/lib/donations/benefactor";

export const DONATION_TERMS_VERSION =
  "bmb-donation-terms-v1.1";

export const checkoutSchema = z.object({
  donation: donationSchema,
  benefactor: benefactorSchema,
  termsAccepted: z.literal(true),
  termsVersion: z.literal(DONATION_TERMS_VERSION),
}).strict().superRefine((data, ctx) => {
  if (
    data.donation.language !==
    data.benefactor.language
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["benefactor", "language"],
      message: "Language mismatch",
    });
  }
});

export type DonationCheckoutRequest =
  z.infer<typeof checkoutSchema>;
