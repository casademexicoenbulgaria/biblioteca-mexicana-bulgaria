import { z } from "zod";

export const contactTopics = [
  "general",
  "donations",
  "authors",
  "publishers",
  "collaboration",
  "sponsorship",
  "other",
] as const;

export const contactSchema = z.object({
  requestId: z.string().uuid(),
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(254),
  language: z.enum(["es", "en", "bg"]),
  topic: z.enum(contactTopics),
  message: z.string().trim().min(10).max(4000),
  privacyAccepted: z.literal(true),
  website: z.string().max(0),
}).strict();

export type ContactRequest = z.infer<typeof contactSchema>;
