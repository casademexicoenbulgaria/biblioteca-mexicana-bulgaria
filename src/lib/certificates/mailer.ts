import "server-only";
import { requirePaymentEnvironment } from "../payments/environment";
import { Resend } from "resend";

const messages = {
  es: {
    subject: "Nuestro reconocimiento y gratitud",
    greeting: "Apreciable",
    body: "En nombre de la Fundación Casa de México en Bulgaria, agradecemos profundamente tu generosa contribución a la construcción de la Biblioteca Mexicana en Bulgaria.",
    attachment: "Adjuntamos el reconocimiento que testimonia nuestra gratitud por tu participación en este legado.",
    closing: "Con nuestra consideración y estima,",
  },
  en: {
    subject: "Our recognition and gratitude",
    greeting: "Dear",
    body: "On behalf of the Casa de México Foundation in Bulgaria, we express our sincere gratitude for your generous contribution to the Mexican Library in Bulgaria.",
    attachment: "Please find attached our certificate of gratitude in recognition of your contribution to this legacy.",
    closing: "With our highest consideration and appreciation,",
  },
  bg: {
    subject: "Нашата признателност и благодарност",
    greeting: "Уважаеми",
    body: "От името на Фондация „Каса де Мехико ен Булгария“ изразяваме нашата искрена благодарност за Вашия щедър принос към създаването на Мексиканската библиотека в България.",
    attachment: "Приложено Ви изпращаме грамота в знак на признателност за Вашия принос към това наследство.",
    closing: "С уважение и признателност,",
  },
} as const;

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function sendCertificate(input: {
  name: string;
  email: string;
  language: "es" | "en" | "bg";
  folio: string;
  bytes: Buffer;
  idempotencyKey: string;
  environment: "test" | "live";
}) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const contact = process.env.CONTACT_EMAIL;

  if (!apiKey || !from || !contact) {
    throw new Error("CERTIFICATE_EMAIL_NOT_CONFIGURED");
  }

  requirePaymentEnvironment(input.environment);

  const isTest = input.environment === "test";

  if (
    isTest && input.email.toLowerCase() !== contact.toLowerCase()
  ) {
    throw new Error("TEST_RECIPIENT_ONLY");
  }

  const t = messages[input.language];
  const resend = new Resend(apiKey);

  const name = escapeHtml(input.name);
  const folio = escapeHtml(input.folio);

  const response = await resend.emails.send(
    {
      from,
      to: [input.email],
      replyTo: contact,
      subject: isTest ? `[TEST] ${t.subject}` : t.subject,
      html: `
        <div style="background:#F5F0E6;padding:32px">
          <div style="max-width:620px;margin:auto;
            font-family:Georgia,serif;color:#00513B">
            <h1 style="font-size:27px;font-weight:normal">
              Biblioteca Mexicana en Bulgaria
            </h1>
            <p style="color:#A58C56">
              Un monumento vivo de la literatura mexicana
            </p>
            <hr style="border:0;border-top:1px solid #A58C56">
            ${isTest ? `
            <p style="color:#CE1126">
              DOCUMENTO DE PRUEBA — TEST DOCUMENT
            </p>` : ""}
            <p>${t.greeting} ${name},</p>
            <p>${t.body}</p>
            <p>${t.attachment}</p>
            <p>${t.closing}</p>
            <p>
              <strong>Fundación Casa de México en Bulgaria</strong>
            </p>
            <p>Sofía, Bulgaria</p>
            <p style="font-size:12px">${folio}</p>
          </div>
        </div>
      `,
      attachments: [
        {
          filename: `${input.folio}.pdf`,
          content: input.bytes,
        },
      ],
    },
    {
      idempotencyKey: `bmb-certificate-${input.idempotencyKey}`,
    }
  );

  if (response.error || !response.data?.id) {
    throw new Error("CERTIFICATE_EMAIL_NOT_ACCEPTED");
  }

  return {
    providerMessageId: response.data.id,
    accepted: true,
  };
}
