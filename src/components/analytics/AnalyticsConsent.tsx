"use client";

import { useSyncExternalStore, useEffect } from "react";

const ID = "G-ES23WN6SK4";
const KEY = "bmb-analytics-consent-v1";
const EVENT = "bmb-analytics-change";

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getConsent() {
  try {
    return localStorage.getItem(KEY) || "pending";
  } catch {
    return "pending";
  }
}

function saveConsent(value: string) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    return;
  }
  window.location.reload();
}

function resetConsent() {
  localStorage.removeItem(KEY);
  window.location.reload();
}

export default function AnalyticsConsent() {
  const consent = useSyncExternalStore(
    subscribe,
    getConsent,
    () => "loading"
  );

  useEffect(() => {
    if (consent !== "accepted") return;
    if (window.location.hostname !== "bibliotecamexicana.org" &&
        window.location.hostname !== "www.bibliotecamexicana.org") return;

    if (document.getElementById("bmb-google-analytics")) return;

    const script = document.createElement("script");
    script.id = "bmb-google-analytics";
    script.async = true;
    script.src =
      `https://www.googletagmanager.com/gtag/js?id=${ID}`;

    const initialization = document.createElement("script");

    initialization.textContent = `
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('consent', 'default', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      });
      gtag('js', new Date());
      gtag('config', '${ID}', {
        allow_google_signals: false,
        allow_ad_personalization_signals: false
      });
    `;

    document.head.appendChild(initialization);
    document.head.appendChild(script);
  }, [consent]);

  if (consent === "loading") return null;

  if (consent !== "pending") {
    return (
      <button
        type="button"
        onClick={resetConsent}
        style={{
          display: "block",
          margin: "8px auto",
          fontSize: "12px",
          textDecoration: "underline",
          cursor: "pointer"
        }}
      >
        Cookies / Cookie settings / Бисквитки
      </button>
    );
  }

  return (
    <aside
      aria-label="Cookie preferences"
      style={{
        position: "fixed",
        bottom: "16px",
        left: "16px",
        width: "min(360px, calc(100vw - 32px))",
        background: "#ffffff",
        color: "#00513B",
        border: "1px solid #00513B",
        padding: "16px",
        boxShadow: "0 4px 20px #0002",
        zIndex: 9999,
        fontSize: "14px"
      }}
    >
      <p>
        Utilizamos Google Analytics para medir visitas
        con tu consentimiento.
      </p>
      <p>
        We use Google Analytics to measure visits
        with your consent.
      </p>
      <p>
        Използваме Google Analytics за статистика
        с Вашето съгласие.
      </p>
      <div style={{
        display: "flex",
        gap: "8px",
        marginTop: "12px"
      }}>
        {[
          ["accepted", "Aceptar / Accept / Приемам"],
          ["rejected", "Rechazar / Reject / Отказвам"]
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => saveConsent(value)}
            style={{
              flex: 1,
              background: "#00513B",
              color: "#ffffff",
              padding: "8px",
              cursor: "pointer",
              border: "none"
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </aside>
  );
}
