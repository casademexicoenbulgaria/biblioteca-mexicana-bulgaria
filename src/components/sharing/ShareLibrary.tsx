"use client";

import { useState } from "react";
import styles from "./ShareLibrary.module.css";

const BASE = "https://bibliotecamexicana.org";
const TITLE = "Biblioteca Mexicana en Bulgaria";
const MESSAGE =
  "Hay muchas maneras de llevar a México en el corazón. " +
  "Hemos elegido sus letras. Sé parte de este legado.";

function campaignUrl(channel: string) {
  const url = new URL(BASE);

  url.searchParams.set("utm_source", channel);
  url.searchParams.set("utm_medium", "share");
  url.searchParams.set("utm_campaign", "bmb_comunidad");

  return url.toString();
}

function track(channel: string) {
  try {
    if (
      localStorage.getItem("bmb-analytics-consent-v1")
      !== "accepted"
    ) return;

    if (!["bibliotecamexicana.org",
           "www.bibliotecamexicana.org"]
          .includes(window.location.hostname)) return;

    const analytics = window as Window & {
      gtag?: (...args: unknown[]) => void;
    };

    analytics.gtag?.("event", "share_click", {
      method: channel,
      content_type: "institutional_campaign",
      item_id: "bmb_comunidad"
    });
  } catch {
    // Compartir debe funcionar incluso sin Analytics.
  }
}

function socialUrl(channel: string) {
  const url = encodeURIComponent(campaignUrl(channel));
  const text = encodeURIComponent(MESSAGE);

  switch (channel) {
    case "whatsapp":
      return `https://wa.me/?text=${text}%20${url}`;

    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${url}`;

    case "telegram":
      return `https://t.me/share/url?url=${url}&text=${text}`;

    case "x":
      return `https://twitter.com/intent/tweet?url=${url}&text=${text}`;

    case "linkedin":
      return `https://www.linkedin.com/sharing/share-offsite/?url=${url}`;

    default:
      return `mailto:?subject=${encodeURIComponent(TITLE)}&body=${text}%0A%0A${url}`;
  }
}

const channels = [
  ["whatsapp", "WhatsApp"],
  ["facebook", "Facebook"],
  ["telegram", "Telegram"],
  ["x", "X"],
  ["linkedin", "LinkedIn"],
  ["email", "Correo / Email"]
];

export default function ShareLibrary() {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    track("copy_link");

    try {
      await navigator.clipboard.writeText(
        campaignUrl("copy_link")
      );

      setCopied(true);
    } catch {
      window.prompt(
        "Copiar enlace / Copy link",
        campaignUrl("copy_link")
      );
    }
  }

  async function nativeShare() {
    track("native_share");

    if (!navigator.share) {
      await copyLink();
      return;
    }

    try {
      await navigator.share({
        title: TITLE,
        text: MESSAGE,
        url: campaignUrl("native_share")
      });
    } catch {
      // El visitante puede cancelar voluntariamente.
    }
  }

  return (
    <section className={styles.section}
             aria-label="Compartir la biblioteca">

      <p className={styles.overline}>
        LAS LETRAS DE MÉXICO NO CONOCEN FRONTERAS
      </p>

      <h2>Ayúdanos a llevarlas más lejos.</h2>

      <p>
        Compartir esta iniciativa es también
        una manera de contribuir.
      </p>

      <div className={styles.buttons}>
        {channels.map(([channel, label]) => (
          <a key={channel}
             href={socialUrl(channel)}
             target={channel === "email" ? undefined : "_blank"}
             rel="noopener noreferrer"
             onClick={() => track(channel)}>
            {label}
          </a>
        ))}

        <button type="button" onClick={nativeShare}>
          Compartir / Share
        </button>

        <button type="button" onClick={copyLink}>
          {copied ? "Enlace copiado ✓" : "Copiar enlace"}
        </button>

        <a href="/sharing/biblioteca-social.jpg"
           download="biblioteca-mexicana-en-bulgaria.jpg"
           onClick={() => track("download_image")}>
          Descargar imagen
        </a>
      </div>

      <p className={styles.small} aria-live="polite">
        Comparte · Share · Споделете
        {copied && " — Enlace copiado"}
      </p>
    </section>
  );
}
