"use client";

import DonationSecurity from "./DonationSecurity";

import {
  DONATION_TERMS_VERSION,
} from "@/lib/payments/checkout-schema";

import InstitutionalExLibris from "@/components/branding/InstitutionalExLibris";


import { useState, useRef } from "react";
import type { FormEvent } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";

import {
  checkoutMessages,
  type CheckoutLanguage,
} from "@/lib/i18n/checkout";

import { institution } from "@/config/institution";

import BenefactorFields, {
  type BenefactorDraft,
} from "./BenefactorFields";

import {
  benefactorSchema,
} from "@/lib/donations/benefactor";


type Currency = "EUR" | "MXN";

const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

const stripePromise = typeof key === "string" && (
  process.env.NODE_ENV === "development"
    ? key?.startsWith("pk_test_")
    : key?.startsWith("pk_live_")
)
  ? loadStripe(key)
  : null;

const presets = {
  EUR: [10, 25, 50, 100],
  MXN: [250, 500, 1000, 2500],
};

function money(
  amount: number,
  currency: Currency,
  language: CheckoutLanguage
) {
  const locales = {
    es: "es-MX",
    en: "en-GB",
    bg: "bg-BG",
  };

  return new Intl.NumberFormat(locales[language], {
    style: "currency",
    currency,
    currencyDisplay: "code",
  }).format(amount);
}

function PaymentForm({
  language,
  amount,
  currency,
  onBack,
}: {
  language: CheckoutLanguage;
  amount: number;
  currency: Currency;
  onBack: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();

  const t = checkoutMessages[language];

  const lock = useRef(false);

  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [finished, setFinished] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (!stripe || !elements || lock.current || finished) {
      return;
    }

    lock.current = true;
    setBusy(true);
    setMessage("");

    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: new URL(
            "/donar",
            window.location.origin
          ).href,
        },
        redirect: "if_required",
      });

      if (result.error) {
        setMessage(result.error.message || t.error);
      } else {
        setFinished(true);
        setMessage(
          result.paymentIntent?.status === "succeeded"
            ? t.success
            : t.pending
        );
      }
    } catch (err) {
      const detail = err instanceof Error
        ? err.message
        : "UNKNOWN_ERROR";

      setMessage(
        process.env.NODE_ENV === "development"
          ? `${t.error} (${detail})`
          : t.error
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}
          className="bmb-checkout-fields">

      {!finished && (
        <>
          <div className="bmb-checkout-total">
            {money(amount, currency, language)}
          </div>

          <PaymentElement
            options={{ layout: "tabs" }}
            onReady={() => setReady(true)}
            onLoadError={(event) => {
              setReady(false);

              const error = event.error;

              setMessage(
                `Stripe: ${error.type || "LOAD_ERROR"} | ` +
                `${error.code || "NO_CODE"} | ` +
                `${error.message || "NO_MESSAGE"}`
              );
            }}
          />

          <button
            type="submit"
            className="bmb-donate bmb-checkout-primary"
            disabled={!stripe || !elements || !ready || busy}
          >
            {busy
              ? t.loading
              : `${t.pay} ${money(amount, currency, language)}`}
          </button>

          <button
            type="button"
            className="bmb-checkout-back"
            disabled={busy}
            onClick={onBack}
          >
            ← {t.back}
          </button>
        </>
      )}

      {message && (
        <p role="status">{message}</p>
      )}
    </form>
  );
}

export default function DonationCheckout({ preferredBook = null, defaultCurrency = "EUR" }: { preferredBook?: { isbn13: string; title: string; suggestedEurMinor: number | null; suggestedMxnMinor: number | null; exchange?: { mxnPerEur: number; date: string; source: string } | null } | null; defaultCurrency?: Currency }) {
  const [language, setLanguage] =
    useState<CheckoutLanguage>("es");

  const [currency, setCurrency] =
    useState<Currency>(defaultCurrency);

  const [amount, setAmount] = useState(() => {
    const minor = defaultCurrency === "EUR" ? preferredBook?.suggestedEurMinor : preferredBook?.suggestedMxnMinor;
    return minor == null ? (preferredBook?.suggestedMxnMinor != null ? "" : defaultCurrency === "EUR" ? "25" : "500") : (minor / 100).toFixed(2);
  });
  const suggestedMinor = currency === "EUR" ? preferredBook?.suggestedEurMinor : preferredBook?.suggestedMxnMinor;
  const suggested = suggestedMinor == null ? null : suggestedMinor / 100;

  const [benefactor, setBenefactor] =
    useState<BenefactorDraft>({
      recognition: "private",
      type: "person",
      displayName: "",
      email: "",
      publicConsent: false,
    });


  const [securityToken, setSecurityToken] = useState("");
  const [securityVersion, setSecurityVersion] = useState(0);

  const [termsAccepted, setTermsAccepted] =
    useState(false);

  const termsText = {
    es: "He leído y acepto las condiciones de donación.",
    en: "I have read and accept the donation terms.",
    bg: "Прочетох и приемам условията за дарение.",
  };

  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const lock = useRef(false);
  const attempt = useRef({
    fingerprint: "",
    id: "",
  });

  const t = checkoutMessages[language];

  async function prepare(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;

    const validatedBenefactor =
      benefactorSchema.safeParse(
        benefactor.recognition === "anonymous"
          ? {
              recognition: "anonymous",
              language,
              publicConsent: false,
            }
          : {
              ...benefactor,
              language,
            }
      );

    if (
      !validatedBenefactor.success ||
      !termsAccepted ||
      !securityToken
    ) {
      setError(t.invalid);
      return;
    }

    const value = Number(amount);
    const minor = Math.round(value * 100);

    const min = currency === "EUR" ? 100 : 2000;
    const max = currency === "EUR" ? 1000000 : 20000000;

    if (
      !/^\d+(\.\d{1,2})?$/.test(amount) ||
      !Number.isSafeInteger(minor) ||
      minor < min ||
      minor > max
    ) {
      setError(t.invalid);
      return;
    }

    lock.current = true;
    setBusy(true);
    setError("");

    const fingerprint = JSON.stringify({
      currency,
      amountMinor: minor,
      language,
      benefactor: validatedBenefactor.data,
      termsVersion: DONATION_TERMS_VERSION,
      termsAccepted,
      preferredIsbn: preferredBook?.isbn13,
    });

    if (attempt.current.fingerprint !== fingerprint) {
      attempt.current = {
        fingerprint,
        id: crypto.randomUUID(),
      };
    }

    try {
      const response = await fetch(
        "/api/payments/intent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            donation: {
              requestId: attempt.current.id,
              preferredIsbn: preferredBook?.isbn13,
              amountMinor: minor,
              currency,
              language,
            },
            benefactor: validatedBenefactor.data,
            turnstileToken: securityToken,
            termsAccepted,
            termsVersion: DONATION_TERMS_VERSION,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.clientSecret) {
        throw new Error(
        `HTTP ${response.status}: ${
          data.error === "INVALID_ORIGIN"
            ? `INVALID_ORIGIN | Recibido: ${
                data.receivedOrigin
              } | Esperado: ${
                data.expectedOrigin
              }`
            : data.error || "INITIALIZATION_FAILED"
        }`
      );
      }

      setSecret(data.clientSecret);
    } catch (err) {
      const detail = err instanceof Error
        ? err.message
        : "UNKNOWN_ERROR";

      setError(
        process.env.NODE_ENV === "development"
          ? `${t.error} (${detail})`
          : t.error
      );
    } finally {
      lock.current = false;
      setBusy(false);
      setSecurityToken("");
      setSecurityVersion(value => value + 1);
    }
  }

  return (
    <main className="bmb-donation-page"
          lang={language}>

      <div className="bmb-shell">

        <div className="bmb-checkout-languages">
          {(["es", "en", "bg"] as const).map((lang) => (
            <button
              type="button"
              key={lang}
              disabled={busy || Boolean(secret)}
              aria-pressed={language === lang}
              onClick={() => {
                setLanguage(lang);
                setTermsAccepted(false);
                setError("");
              }}
            >
              {lang.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="bmb-donation-grid">

          <section className="bmb-donation-story">
<InstitutionalExLibris compact />
            <h1>{t.title}</h1>
            <p>{t.story}</p>

            <div className="bmb-donation-stats">
              <div>
                <strong>
                  {institution.collection.receivedBooksMinimum}+
                </strong>
                <span>{t.books}</span>
              </div>

              <div>
                <strong>
                  {institution.collection.initialTarget}
                </strong>
                <span>{t.target}</span>
              </div>
            </div>

            <p className="bmb-donation-motto">
              {t.subtitle}
            </p>
          </section>

          <section className="bmb-donation-form">

            {process.env.NODE_ENV === "development" && (
              <p className="bmb-checkout-test">
                {t.test}
              </p>
            )}

            {preferredBook && <div className="bmb-checkout-total" style={{ fontSize: "16px", marginBottom: "1rem" }}>
              <strong>{preferredBook.title}</strong>
              <p>ISBN {preferredBook.isbn13}</p>
              {preferredBook.suggestedMxnMinor != null && <dl style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "6px 12px", margin: "14px 0", fontSize: "15px", textAlign: "left" }}>
                <dt>{{ es: "Precio de referencia del libro", en: "Reference book price", bg: "Ориентировъчна цена на книгата" }[language]}</dt>
                <dd style={{ margin: 0 }}>{money((preferredBook.suggestedMxnMinor - 3000) / 100, "MXN", language)}</dd>
                <dt>{{ es: "Aportación logística", en: "Logistics contribution", bg: "Логистичен принос" }[language]}</dt>
                <dd style={{ margin: 0 }}>{money(30, "MXN", language)}</dd>
                <dt><strong>{{ es: "Total sugerido", en: "Suggested total", bg: "Препоръчителна обща сума" }[language]}</strong></dt>
                <dd style={{ margin: 0 }}><strong>{money(preferredBook.suggestedMxnMinor / 100, "MXN", language)}</strong>{preferredBook.suggestedEurMinor != null && <div>{money(preferredBook.suggestedEurMinor / 100, "EUR", language)}</div>}</dd>
              </dl>}
              {preferredBook.exchange && <p>1 EUR = {preferredBook.exchange.mxnPerEur.toLocaleString(language === "es" ? "es-MX" : language === "bg" ? "bg-BG" : "en-GB", { maximumFractionDigits: 4 })} MXN · {preferredBook.exchange.source} · {preferredBook.exchange.date}</p>}
              {currency === "EUR" && preferredBook.suggestedMxnMinor != null && !preferredBook.exchange && <p>{{ es: "Tipo de cambio no disponible. Elige un importe en EUR o cambia a MXN para usar el precio base.", en: "Exchange rate unavailable. Choose a EUR amount or switch to MXN to use the base price.", bg: "Валутният курс не е наличен. Изберете сума в EUR или преминете към MXN." }[language]}</p>}
              <p>{{ es: "Dona este libro a la Biblioteca por el importe sugerido o elige otra cantidad. Precio editorial de referencia sujeto a disponibilidad.", en: "Donate this book to the Library at the suggested amount or choose another amount. Reference book price subject to availability.", bg: "Дарение за включване на това издание в библиотеката. Цената и наличността са ориентировъчни; можете да изберете друга сума." }[language]}</p>
            </div>}
            <h2>{t.amount}</h2>

            {!secret ? (
              <form
                onSubmit={prepare}
                className="bmb-checkout-fields"
              >

                <fieldset disabled={busy}>
                  <legend>{t.currency}</legend>

                  <div className="bmb-checkout-currencies">
                    {(["MXN", "EUR"] as const).map((c) => (
                      <button
                        type="button"
                        key={c}
                        aria-pressed={currency === c}
                        onClick={() => {
                          setCurrency(c);
                          const bookAmount = c === "EUR" ? preferredBook?.suggestedEurMinor : preferredBook?.suggestedMxnMinor;
                          setAmount(bookAmount == null ? (preferredBook?.suggestedMxnMinor != null ? "" : c === "EUR" ? "25" : "500") : (bookAmount / 100).toFixed(2));
                          setError("");
                        }}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </fieldset>

                {suggested !== null && <div>
                  <button type="button" className="bmb-donate" disabled={busy}
                    aria-pressed={Number(amount) === suggested}
                    onClick={() => { setAmount(suggested.toFixed(2)); setError(""); }}>
                    {{ es: "Donar este libro", en: "Donate this book", bg: "Дарете тази книга" }[language]} · {money(suggested, currency, language)}
                  </button>
                  <p>{{ es: "Importe sugerido: incluye el precio de referencia y la aportación logística. Puedes elegir otro importe.", en: "Suggested amount includes the reference book price and logistics contribution. You may choose another amount.", bg: "Препоръчителната сума включва ориентировъчната цена и логистичния принос. Можете да изберете друга сума." }[language]}</p>
                </div>}
                <div className="bmb-checkout-presets">
                  {presets[currency].map((n) => (
                    <button
                      type="button"
                      key={n}
                      disabled={busy}
                      aria-pressed={Number(amount) === n}
                      onClick={() => {
                        setAmount(String(n));
                        setError("");
                      }}
                    >
                      {currency === "EUR" ? "€" : "$"}
                      {n}
                    </button>
                  ))}
                </div>

                <label htmlFor="donation-amount">
                  {t.custom} ({currency})
                </label>

                <input
                  id="donation-amount"
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  disabled={busy}
                  required
                  onChange={(e) => {
                    setAmount(e.target.value.replace(",", "."));
                    setError("");
                  }}
                />

                <BenefactorFields
                  language={language}
                  value={benefactor}
                  onChange={setBenefactor}
                  disabled={busy}
                />

                <label style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  fontSize: "14px",
                  lineHeight: 1.5,
                }}>
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    disabled={busy}
                    required
                    onChange={(e) => {
                      setTermsAccepted(e.target.checked);
                      setError("");
                    }}
                  />
                  <span>
                    {termsText[language]}
                    {" "}
                    <a
                      href={`/condiciones-de-donacion?lang=${language}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        color: "#00513b",
                        textDecoration: "underline",
                      }}
                    >
                      {{
                        es: "Consultar condiciones",
                        en: "Read the terms",
                        bg: "Вижте условията",
                      }[language]}
                    </a>
                  </span>
                </label>

                <DonationSecurity
                  key={`${language}-${securityVersion}`}
                  language={language}
                  onToken={setSecurityToken}
                />

                {error && <p role="alert">{error}</p>}

                <button
                  type="submit"
                  className="bmb-donate bmb-checkout-primary"
                  disabled={
                    busy ||
                    !stripePromise ||
                    !termsAccepted ||
                    !securityToken
                  }
                >
                  {busy ? t.loading : t.next}
                  <span aria-hidden="true">→</span>
                </button>
              </form>
            ) : (
              <Elements
                stripe={stripePromise}
                options={{
                  clientSecret: secret,
                  locale: language,
                  appearance: {
                    theme: "stripe",
                    variables: {
                      colorPrimary: "#14283f",
                      colorBackground: "#ffffff",
                      colorText: "#14283f",
                      colorDanger: "#CE1126",
                      fontFamily: "Arial, sans-serif",
                      borderRadius: "3px",
                      spacingUnit: "5px",
                    },
                  },
                }}
              >
                <PaymentForm
                  language={language}
                  amount={Number(amount)}
                  currency={currency}
                  onBack={() => {
                    setSecret("");
                    attempt.current = {
                      fingerprint: "",
                      id: "",
                    };
                  }}
                />
              </Elements>
            )}

            <p className="bmb-payment-security">
              {t.secure}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
