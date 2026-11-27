import { z } from "zod";

export const recognitionModes = [
  "private",
  "public",
  "anonymous",
] as const;

export const benefactorTypes = [
  "person",
  "family",
  "company",
  "institution",
] as const;

const identifiedBenefactor = z.object({
  type: z.enum(benefactorTypes),
  displayName: z.string().trim().min(2).max(180),
  email: z.string().trim().email().max(254),
  language: z.enum(["es", "en", "bg"]),
});

export const benefactorSchema =
  z.discriminatedUnion("recognition", [
    identifiedBenefactor.extend({
      recognition: z.literal("private"),
      publicConsent: z.literal(false),
    }).strict(),

    identifiedBenefactor.extend({
      recognition: z.literal("public"),
      publicConsent: z.literal(true),
    }).strict(),

    z.object({
      recognition: z.literal("anonymous"),
      language: z.enum(["es", "en", "bg"]),
      publicConsent: z.literal(false),
    }).strict(),
  ]);

export type Benefactor =
  z.infer<typeof benefactorSchema>;

export const recognitionPolicy = {
  format: "A4-landscape",
  languages: ["es", "bg"],
  showDonationAmount: false,
  showPersonalSignature: false,
  showPersonalIssuerName: false,
  institutionalIssuer: true,
  printable: true,
  archiveRequired: true,
  deliveryAfterConfirmedPayment: true,
  defaultRecognition: "private",
} as const;
