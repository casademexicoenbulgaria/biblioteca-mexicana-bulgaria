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

    if (!["bibliotecamexicana.org", "www.bibliotecamexicana.org"]
      .includes(window.location.hostname)) return;

    const analytics = window as Window & {
      gtag?: (...args: unknown[]) => void;
    };

    analytics.gtag?.("event", "share_click", {
      method: channel,
      content_type: "institutional_campaign",
      item_id: "bmb_comunidad",
    });
  } catch {
    // no-op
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
    case "email":
      return `mailto:?subject=${encodeURIComponent(TITLE)}&body=${text}%0A%0A${url}`;
    default:
      return campaignUrl(channel);
  }
}

function Icon({
  name,
  className = "",
}: {
  name:
    | "whatsapp"
    | "facebook"
    | "telegram"
    | "x"
    | "linkedin"
    | "email"
    | "copy"
    | "share"
    | "download"
    | "instagram";
  className?: string;
}) {
  switch (name) {
    case "whatsapp":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
          <path fill="currentColor" d="M20.52 3.48A11.86 11.86 0 0 0 12.07 0C5.48 0 .12 5.36.12 11.95c0 2.1.55 4.16 1.6 5.98L0 24l6.23-1.63a11.92 11.92 0 0 0 5.84 1.49h.01c6.58 0 11.94-5.36 11.94-11.95 0-3.19-1.24-6.18-3.5-8.43ZM12.08 21.84h-.01a9.9 9.9 0 0 1-5.05-1.39l-.36-.21-3.7.97.99-3.61-.23-.37a9.9 9.9 0 0 1-1.52-5.28c0-5.46 4.43-9.89 9.89-9.89 2.64 0 5.12 1.03 6.99 2.89a9.82 9.82 0 0 1 2.9 7c0 5.45-4.44 9.89-9.9 9.89Zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.39-1.47-.89-.79-1.49-1.76-1.66-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.48-.5-.67-.51h-.57c-.2 0-.52.08-.8.37-.27.3-1.04 1.02-1.04 2.49 0 1.47 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.48.71.31 1.27.49 1.71.62.72.23 1.38.2 1.9.12.58-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.18-1.42-.08-.12-.28-.2-.58-.35Z"/>
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
          <path fill="currentColor" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07c0 6.02 4.39 11.01 10.13 11.93v-8.44H7.08v-3.49h3.05V9.41c0-3.03 1.79-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.95.93-1.95 1.88v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.08 24 18.09 24 12.07Z"/>
        </svg>
      );
    case "telegram":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
          <path fill="currentColor" d="M21.94 4.66c.17-.79-.3-1.1-1.01-.84L2.84 10.8c-.78.31-.77.75-.14.95l4.64 1.45 1.79 5.57c.22.61.11.85.76.85.5 0 .72-.23 1-.5.18-.18 1.25-1.22 2.47-2.4l5.14 3.8c.95.52 1.63.25 1.87-.88l3.57-16.98ZM8.07 12.86l10.89-6.87c.54-.33 1.03-.15.62.22l-9.32 8.42-.36 3.87-1.83-5.64Z"/>
        </svg>
      );
    case "x":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
          <path fill="currentColor" d="M18.9 2H22l-6.77 7.74L23.2 22h-6.26l-4.9-6.93L5.98 22H2.86l7.25-8.29L.8 2h6.42l4.43 6.27L18.9 2Zm-1.1 18h1.72L6.27 3.9H4.42L17.8 20Z"/>
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
          <path fill="currentColor" d="M4.98 3.5C4.98 4.88 3.87 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1s2.48 1.12 2.48 2.5ZM.3 8.25h4.4V24H.3V8.25ZM8.1 8.25h4.22v2.15h.06c.59-1.11 2.03-2.28 4.18-2.28 4.47 0 5.3 2.94 5.3 6.76V24h-4.39v-8.09c0-1.93-.03-4.41-2.69-4.41-2.7 0-3.11 2.1-3.11 4.27V24H8.1V8.25Z"/>
        </svg>
      );
    case "email":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
          <path fill="currentColor" d="M2 4h20a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 2v.4l10 6.67 10-6.67V6H2Zm20 12V8.8l-9.45 6.3a1 1 0 0 1-1.1 0L2 8.8V18h20Z"/>
        </svg>
      );
    case "copy":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
          <path fill="currentColor" d="M16 1H4a2 2 0 0 0-2 2v12h2V3h12V1Zm4 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Zm0 16H8V7h12v14Z"/>
        </svg>
      );
    case "share":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
          <path fill="currentColor" d="M18 16a2.98 2.98 0 0 0-2.24 1.02l-6.91-3.45a3.1 3.1 0 0 0 0-3.14l6.91-3.45A3 3 0 1 0 15 5a2.9 2.9 0 0 0 .05.52L8.14 8.98a3 3 0 1 0 0 6.04l6.91 3.46A2.9 2.9 0 0 0 15 19a3 3 0 1 0 3-3Z"/>
        </svg>
      );
    case "download":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
          <path fill="currentColor" d="M5 20h14v2H5v-2Zm7-18 5 5h-3v6h-4V7H7l5-5Z"/>
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
          <path fill="currentColor" d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2A3 3 0 0 0 4 7v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm11.5 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"/>
        </svg>
      );
  }
}

const channels = [
  ["whatsapp", "WhatsApp"],
  ["facebook", "Facebook"],
  ["telegram", "Telegram"],
  ["x", "X"],
  ["linkedin", "LinkedIn"],
  ["email", "Correo / Email"],
] as const;

export default function ShareLibrary() {
  const [copied, setCopied] = useState(false);
  const [instagramMessage, setInstagramMessage] = useState(false);

  async function copyLink(channel = "copy_link") {
    track(channel);

    try {
      await navigator.clipboard.writeText(campaignUrl(channel));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt(
        "Copiar enlace / Copy link",
        campaignUrl(channel)
      );
    }
  }

  async function nativeShare(channel = "native_share") {
    track(channel);

    if (!navigator.share) {
      await copyLink(channel);
      return;
    }

    try {
      await navigator.share({
        title: TITLE,
        text: MESSAGE,
        url: campaignUrl(channel),
      });
    } catch {
      // no-op
    }
  }

  async function handleInstagram() {
    track("instagram");

    const isMobile =
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    await copyLink("instagram");

    if (isMobile && typeof navigator.share === "function") {
      await nativeShare("instagram_native");
    }

    setInstagramMessage(true);
    window.setTimeout(() => setInstagramMessage(false), 5000);
  }

  return (
    <section
      className={styles.section}
      aria-label="Compartir la biblioteca"
    >
      <p className={styles.overline}>
        LAS LETRAS DE MÉXICO NO CONOCEN FRONTERAS
      </p>

      <h2>Ayúdanos a llevarlas más lejos.</h2>

      <p className={styles.intro}>
        Compartir esta iniciativa es también una manera de contribuir.
      </p>

      <div className={styles.buttons}>
        {channels.map(([channel, label]) => (
          <a
            key={channel}
            href={socialUrl(channel)}
            target={channel === "email" ? undefined : "_blank"}
            rel="noopener noreferrer"
            onClick={() => track(channel)}
            className={styles.iconButton}
            aria-label={label}
            title={label}
          >
            <Icon name={channel} className={styles.icon} />
          </a>
        ))}

        <button
          type="button"
          onClick={handleInstagram}
          className={styles.iconButton}
          aria-label="Instagram"
          title="Instagram"
        >
          <Icon name="instagram" className={styles.icon} />
        </button>

        <button
          type="button"
          onClick={() => nativeShare("native_share")}
          className={styles.iconButton}
          aria-label="Compartir"
          title="Compartir"
        >
          <Icon name="share" className={styles.icon} />
        </button>

        <button
          type="button"
          onClick={() => copyLink("copy_link")}
          className={styles.iconButton}
          aria-label="Copiar enlace"
          title="Copiar enlace"
        >
          <Icon name="copy" className={styles.icon} />
        </button>

        <a
          href="/sharing/biblioteca-social.jpg"
          download="biblioteca-mexicana-en-bulgaria.jpg"
          onClick={() => track("download_image")}
          className={styles.iconButton}
          aria-label="Descargar imagen"
          title="Descargar imagen"
        >
          <Icon name="download" className={styles.icon} />
        </a>
      </div>

      <p className={styles.helper} aria-live="polite">
        {copied && "Enlace copiado. "}
        {instagramMessage &&
          "Instagram: descarga la imagen y añade el enlace mediante el sticker de tu historia."}
      </p>

      <p className={styles.small}>
        Comparte · Share · Споделете
      </p>
    </section>
  );
}
