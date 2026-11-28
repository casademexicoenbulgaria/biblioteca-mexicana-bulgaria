"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render: (
    element: HTMLElement,
    options: Record<string, unknown>
  ) => string;
  remove: (id: string) => void;
};

export default function DonationSecurity({
  language,
  onToken,
}: {
  language: "es" | "en" | "bg";
  onToken: (token: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  const siteKey =
    process.env.NODE_ENV === "development"
      ? "1x00000000000000000000AA"
      : process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    const api = (
      window as Window & {
        turnstile?: TurnstileApi
      }
    ).turnstile;

    if (!ready || !api || !container.current || !siteKey) {
      return;
    }

    const id = api.render(container.current, {
      sitekey: siteKey,
      action: "donation",
      language: language === "bg" ? "auto" : language,
      theme: "light",
      callback: (token: string) => onToken(token),
      "expired-callback": () => onToken(""),
      "error-callback": () => onToken(""),
      "timeout-callback": () => onToken(""),
    });

    return () => {
      api.remove(id);
      onToken("");
    };
  }, [ready, language, siteKey, onToken]);

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
      <div ref={container} />

      {!siteKey && (
        <p role="alert">
          {{
            es: "Verificación de seguridad no disponible.",
            en: "Security verification unavailable.",
            bg: "Проверката за сигурност не е достъпна.",
          }[language]}
        </p>
      )}
    </>
  );
}
