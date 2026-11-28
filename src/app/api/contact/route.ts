import { NextResponse } from "next/server";
import { contactSchema } from "@/lib/contact/schema";
import { verifyTurnstile } from "@/lib/contact/turnstile";
import {
  registerContact,
  updateContactDelivery,
} from "@/lib/contact/database";
import { sendContactEmails } from "@/lib/contact/mailer";



function reply(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: Request) {
  let registered = false;
  let reference: string | undefined;

  try {
    const testing =
      process.env.NODE_ENV === "development";

    const origin = request.headers.get("origin");

    const allowedOrigins = testing
      ? [
          "http://localhost:3000",
          "http://127.0.0.1:3000",
          "https://fluffy-eureka-r7rr7x7xp6vx3x966-3000.app.github.dev",
        ]
      : ["https://bibliotecamexicana.org"];

    if (!origin || !allowedOrigins.includes(origin)) {
      return reply({ error: "INVALID_ORIGIN" }, 403);
    }

    if (
      !request.headers.get("content-type")
        ?.startsWith("application/json")
    ) {
      return reply({ error: "INVALID_CONTENT" }, 415);
    }

    const reader = request.body?.getReader();

    if (!reader) {
      return reply({ error: "INVALID_CONTENT" }, 400);
    }

    const chunks: Uint8Array[] = [];
    let size = 0;

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      size += value.byteLength;

      if (size > 32768) {
        await reader.cancel();
        return reply({ error: "BODY_TOO_LARGE" }, 413);
      }

      chunks.push(value);
    }

    let body;

    try {
      body = JSON.parse(
        Buffer.concat(chunks).toString("utf8")
      );
    } catch {
      return reply({ error: "INVALID_CONTENT" }, 400);
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return reply({ error: "INVALID_CONTENT" }, 400);
    }

    const { turnstileToken, ...fields } = body;

    if (typeof turnstileToken !== "string") {
      return reply({ error: "VERIFICATION_REQUIRED" }, 400);
    }

    const parsed = contactSchema.safeParse(fields);

    if (!parsed.success) {
      return reply({ error: "INVALID_FIELDS" }, 400);
    }

    const verified = await verifyTurnstile(turnstileToken);

    if (!verified) {
      return reply({ error: "VERIFICATION_FAILED" }, 403);
    }

    const contact = parsed.data;

    if (
      testing &&
      contact.email.toLowerCase() !==
        process.env.CONTACT_EMAIL?.toLowerCase()
    ) {
      return reply({ error: "TEST_RECIPIENT_ONLY" }, 403);
    }

    const record = await registerContact(
      contact,
      "bmb-contact-privacy-v1.0"
    );

    if (record.limited) {
      return reply({ error: "RATE_LIMITED" }, 429);
    }

    if (!record.created) {
      return reply({ error: "DUPLICATE_REQUEST" }, 409);
    }

    registered = true;
    reference = record.reference;

    let notificationAccepted = false;
    let confirmationAccepted = false;
    let notificationId: string | null = null;
    let confirmationId: string | null = null;

    try {
      const delivery = await sendContactEmails(contact);

      notificationAccepted = delivery.received;
      confirmationAccepted = delivery.confirmationAccepted;
      notificationId = delivery.notificationId;
      confirmationId = delivery.confirmationId;
    } catch {
      console.error("CONTACT_EMAIL_PROCESSING_FAILED");
    }

    try {
      await updateContactDelivery(
        contact.requestId,
        notificationAccepted ? "accepted" : "pending",
        confirmationAccepted ? "accepted" : "pending",
        notificationId,
        confirmationId
      );
    } catch {
      console.error("CONTACT_DELIVERY_STATUS_FAILED");
    }

    return reply({
      received: true,
      reference,
      confirmationAccepted,
    }, 201);

  } catch {
    console.error("CONTACT_REQUEST_FAILED");

    if (registered) {
      return reply({
        received: true,
        reference,
        confirmationAccepted: false,
      }, 201);
    }

    return reply({ error: "CONTACT_UNAVAILABLE" }, 503);
  }
}
