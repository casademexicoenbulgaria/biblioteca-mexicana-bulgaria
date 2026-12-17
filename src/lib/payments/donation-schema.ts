import { z } from "zod";

export const supportedCurrencies = ["EUR", "MXN"] as const;

export const supportedLanguages = ["es", "en", "bg"] as const;

export const donationLimits = {
  EUR: { min: 100, max: 1000000 },
  MXN: { min: 2000, max: 20000000 },
} as const;

export const donationSchema = z.object({
  requestId: z.string().uuid(),
  preferredIsbn: z.string().regex(/^[0-9]{13}$/).optional(),
  amountMinor: z.number().int().positive(),
  currency: z.enum(supportedCurrencies),
  language: z.enum(supportedLanguages),
}).strict().superRefine((data, ctx) => {
  const limits = donationLimits[data.currency];

  if (
    data.amountMinor < limits.min ||
    data.amountMinor > limits.max
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["amountMinor"],
      message: "Invalid donation amount",
    });
  }
});
