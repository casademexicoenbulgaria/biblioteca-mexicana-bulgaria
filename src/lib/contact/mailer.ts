import "server-only";
import { Resend } from "resend";
import type { ContactRequest } from "./schema";
import { contactMessages } from "./messages";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function sendContactEmails(
  contact: ContactRequest
) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const recipient = process.env.CONTACT_EMAIL;

  if (!key || !from || !recipient) {
    throw new Error("CONTACT_NOT_CONFIGURED");
  }

  const resend = new Resend(key);
  const t = contactMessages[contact.language];

  const reference = `BMB-${contact.requestId.toUpperCase()}`;

  const name = escapeHtml(contact.name);
  const email = escapeHtml(contact.email);
  const message = escapeHtml(contact.message)
    .replaceAll("\n", "<br>");

  const identities = {
    es: {
      library: "Biblioteca Mexicana en Bulgaria",
      foundation: "Fundación Casa de México en Bulgaria",
      motto: "Un monumento vivo de la literatura mexicana.",
      location: "Sofía, Bulgaria",
    },
    en: {
      library: "Mexican Library in Bulgaria",
      foundation: "Casa de México Foundation in Bulgaria",
      motto: "A living monument to Mexican literature.",
      location: "Sofia, Bulgaria",
    },
    bg: {
      library: "Мексиканска библиотека в България",
      foundation: "Фондация „Каса де Мехико ен Булгария“",
      motto: "Жив паметник на мексиканската литература.",
      location: "София, България",
    },
  };

  const identity = identities[contact.language];

  const internal = await resend.emails.send({
    from,
    to: [recipient],
    replyTo: contact.email,
    subject: `[Biblioteca] ${contactMessages.es.topics[contact.topic]}`,
    html: `
      <div style="font-family:Arial,sans-serif;
                  max-width:650px;margin:auto;
                  padding:30px;color:#202020">
        <h2 style="color:#00513B">
          Nueva comunicación institucional
        </h2>
        <hr>
        <p><strong>Referencia:</strong> ${reference}</p>
        <p><strong>Nombre:</strong> ${name}</p>
        <p><strong>Correo:</strong> ${email}</p>
        <p><strong>Idioma:</strong> ${contact.language}</p>
        <p><strong>Asunto:</strong>
          ${contactMessages.es.topics[contact.topic]}
        </p>
        <hr>
        <p>${message}</p>
      </div>
    `,
  }, {
    idempotencyKey: `contact-internal-${contact.requestId}`,
  });

  if (internal.error) {
    throw new Error("CONTACT_NOTIFICATION_FAILED");
  }

  const confirmation = await resend.emails.send({
    from,
    to: [contact.email],
    replyTo: recipient,
    subject: t.subject,
    html: `
      <div lang="${contact.language}"
           style="background:#F5F0E6;padding:24px">
        <div style="max-width:620px;margin:auto;
                    background:#FFFFFF;
                    font-family:Georgia,serif;
                    color:#242424">
          <div style="background:#00513B;
                      color:#FFFFFF;padding:35px">
            <h1 style="font-weight:normal;
                       font-size:30px;margin:0">
              ${identity.library}
            </h1>
            <p style="font-style:italic">
              ${identity.motto}
            </p>
          </div>

          <div style="padding:35px;
                      font-size:17px;line-height:1.7">

            <h2 style="color:#00513B;
                       font-weight:normal">
              ${t.subject}
            </h2>

            <p>${t.greeting} ${name},</p>

            <p>${t.acknowledgement}</p>

            <p>${t.closing}</p>

            <p style="color:#00513B">
              <strong>${identity.library}</strong>
            </p>

            <hr style="border:0;
                       border-top:1px solid #A58C56">

            <p style="font-size:13px;color:#666666;
                      overflow-wrap:anywhere">
              ${t.reference}:<br>
              ${reference}
            </p>

            <p style="font-size:14px">
              ${identity.foundation}<br>
              ${identity.location}<br>
              bibliotecamexicana.org
            </p>
          </div>
        </div>
      </div>
    `,
  }, {
    idempotencyKey: `contact-confirmation-${contact.requestId}`,
  });

  return {
    reference,
    received: true,
    confirmationAccepted: !confirmation.error
      && Boolean(confirmation.data?.id),
    notificationId: internal.data?.id ?? null,
    confirmationId: confirmation.data?.id ?? null,
  };
}
