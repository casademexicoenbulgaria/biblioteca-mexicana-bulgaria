"use client";

import { useState, useRef, useEffect } from "react";
import type { FormEvent } from "react";
import Script from "next/script";
import { contactMessages } from "@/lib/contact/messages";
import { contactTopics } from "@/lib/contact/schema";
import styles from "./ContactForm.module.css";

type Language = "es" | "en" | "bg";

type TurnstileApi = {
  render: (
    element: HTMLElement,
    options: Record<string, unknown>
  ) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

function getTurnstile(): TurnstileApi | undefined {
  return (
    window as Window & { turnstile?: TurnstileApi }
  ).turnstile;
}

const additional = {
  es: {
    security: "Complete la verificación de seguridad.",
    reference: "Número de referencia",
    another: "Enviar otra comunicación",
    pending: "Su mensaje ha quedado registrado. La confirmación por correo está pendiente.",
    privacyLink: "Aviso de privacidad",
    choose: "Seleccione un asunto",
    unavailable: "El formulario no está disponible temporalmente.",
  },
  en: {
    security: "Please complete the security verification.",
    reference: "Reference number",
    another: "Send another message",
    pending: "Your message has been recorded. Email confirmation is pending.",
    privacyLink: "Privacy notice",
    choose: "Select a subject",
    unavailable: "The form is temporarily unavailable.",
  },
  bg: {
    security: "Моля, завършете проверката за сигурност.",
    reference: "Референтен номер",
    another: "Изпратете друго съобщение",
    pending: "Съобщението Ви е регистрирано. Потвърждението по имейл предстои.",
    privacyLink: "Уведомление за поверителност",
    choose: "Изберете тема",
    unavailable: "Формулярът временно не е достъпен.",
  },
};

export default function ContactForm() {
  const [language, setLanguage] = useState<Language>("es");
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{
    reference: string;
    confirmationAccepted: boolean;
  } | null>(null);

  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const requestId = useRef("");
  const topicField = useRef<HTMLSelectElement>(null);
  const messageField = useRef<HTMLTextAreaElement>(null);

  // A public ISBN is only a suggested donation enquiry; never a payment.
  useEffect(() => {
    const isbn = new URLSearchParams(window.location.search).get("isbn");
    if (!isbn || !/^[0-9]{13}$/.test(isbn)) return;
    if (topicField.current && !topicField.current.value) {
      topicField.current.value = "donations";
    }
    if (messageField.current && !messageField.current.value) {
      messageField.current.value = `Me interesa donar el libro con ISBN ${isbn} a la Biblioteca Mexicana en Bulgaria. Por favor, indíquenme cómo contribuir a su incorporación.`;
    }
  }, []);

  const t = contactMessages[language];
  const a = additional[language];

  const siteKey =
    process.env.NODE_ENV === "development"
      ? "1x00000000000000000000AA"
      : process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    const api = getTurnstile();

    if (!ready || !api || !container.current ||
        !siteKey || receipt) return;

    widget.current = api.render(container.current, {
      sitekey: siteKey,
      action: "contact",
      language: language === "bg" ? "auto" : language,
      theme: "light",
      callback: (value: string) => setToken(value),
      "expired-callback": () => setToken(""),
      "error-callback": () => setToken(""),
    });

    return () => {
      if (widget.current !== null) {
        api.remove(widget.current);
        widget.current = null;
      }
    };
  }, [ready, language, siteKey, receipt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (sending) return;

    setError("");

    if (!token) {
      setError(a.security);
      return;
    }

    const form = new FormData(event.currentTarget);

    if (!requestId.current) {
      requestId.current = crypto.randomUUID();
    }

    setSending(true);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          requestId: requestId.current,
          name: form.get("name"),
          email: form.get("email"),
          topic: form.get("topic"),
          message: form.get("message"),
          website: form.get("website") || "",
          privacyAccepted:
            form.get("privacy") === "on",
          language,
          turnstileToken: token,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.received) {
        throw new Error("CONTACT_FAILED");
      }

      setReceipt({
        reference: result.reference,
        confirmationAccepted:
          result.confirmationAccepted === true,
      });

    } catch {
      setError(t.error);
    } finally {
      setSending(false);
      setToken("");

      if (widget.current !== null) {
        getTurnstile()?.reset(widget.current);
      }
    }
  }

  return (
    <section className={styles.section} lang={language}>

      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />

      <nav className={styles.languages}
           aria-label="Language">
        {(["es", "en", "bg"] as const).map((lang) => (
          <button
            key={lang}
            type="button"
            disabled={sending || receipt !== null}
            aria-pressed={language === lang}
            onClick={() => {
              setLanguage(lang);
              setToken("");
              setError("");
            }}
          >
            {lang === "es" ? "Español" :
             lang === "en" ? "English" : "Български"}
          </button>
        ))}
      </nav>

      <p className={styles.eyebrow}>
        Biblioteca Mexicana en Bulgaria
      </p>

      <h1>{t.title}</h1>
      <p className={styles.introduction}>
        {t.introduction}
      </p>

      {receipt ? (
        <div className={styles.receipt} role="status">
          <p>
            {receipt.confirmationAccepted
              ? t.success
              : a.pending}
          </p>
          <small>{a.reference}</small>
          <strong>{receipt.reference}</strong>
          <button
            type="button"
            className={styles.submit}
            onClick={() => {
              requestId.current = "";
              setReceipt(null);
              setToken("");
            }}
          >
            {a.another}
          </button>
        </div>
      ) : (
        <form onSubmit={submit}
              className={styles.form}>

          <label>
            {t.name}
            <input name="name"
                   autoComplete="name"
                   minLength={2}
                   maxLength={150}
                   required />
          </label>

          <label>
            {t.email}
            <input name="email"
                   type="email"
                   autoComplete="email"
                   maxLength={254}
                   required />
          </label>

          <label>
            {t.topic}
            <select name="topic" ref={topicField}
                    defaultValue=""
                    required>
              <option value="" disabled>
                {a.choose}
              </option>
              {contactTopics.map((topic) => (
                <option key={topic} value={topic}>
                  {t.topics[topic]}
                </option>
              ))}
            </select>
          </label>

          <label>
            {t.message}
            <textarea name="message" ref={messageField}
                      rows={7}
                      minLength={10}
                      maxLength={4000}
                      required />
          </label>

          <div hidden aria-hidden="true">
            <input name="website"
                   tabIndex={-1}
                   autoComplete="off" />
          </div>

          <div className={styles.privacy}>
            <label>
              <input type="checkbox"
                     name="privacy"
                     required />
              <span>{t.privacy}</span>
            </label>
            <a href={`/privacidad?lang=${language}`}
               target="_blank"
               rel="noopener noreferrer">
              {a.privacyLink}
            </a>
          </div>

          <div ref={container} />

          {!siteKey && (
            <p role="alert">{a.unavailable}</p>
          )}

          {error && (
            <p className={styles.error}
               role="alert">{error}</p>
          )}

          <button
            className={styles.submit}
            type="submit"
            disabled={sending || !token || !siteKey}
          >
            {sending ? t.sending : t.submit}
          </button>

        </form>
      )}

      <p className={styles.address}>
        <a href="mailto:contacto@bibliotecamexicana.org">
          contacto@bibliotecamexicana.org
        </a>
      </p>
    </section>
  );
}
