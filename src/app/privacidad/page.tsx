"use client";

import { useState, useEffect } from "react";

type Language = "es" | "en" | "bg";

const notices = {
  es: {
    title: "Aviso de privacidad",
    subtitle: "Correspondencia institucional",
    sections: [
      [
        "Responsable del tratamiento",
        "Fundación Casa de México en Bulgaria, inscrita en Bulgaria con número de identificación 208530554, con sede en Sofía. Contacto: contacto@bibliotecamexicana.org."
      ],
      [
        "Datos personales",
        "Tratamos el nombre, correo electrónico, idioma, asunto y contenido de las comunicaciones recibidas, así como sus referencias y registros técnicos de envío."
      ],
      [
        "Finalidad y fundamento jurídico",
        "Los datos se utilizan para gestionar y responder comunicaciones, dar seguimiento a propuestas y garantizar la seguridad del formulario. El tratamiento se fundamenta en el interés legítimo de la Fundación en gestionar su correspondencia institucional, conforme al artículo 6.1.f del Reglamento General de Protección de Datos."
      ],
      [
        "Proveedores tecnológicos",
        "Utilizamos servicios de Supabase para el almacenamiento, Resend para el envío de comunicaciones y Cloudflare Turnstile para prevenir usos automatizados y abusivos. Estos servicios pueden implicar tratamiento de datos técnicos y personales."
      ],
      [
        "Conservación",
        "Los datos se conservarán durante el tiempo necesario para gestionar la comunicación y atender las obligaciones jurídicas aplicables."
      ],
      [
        "Derechos",
        "Puede solicitar el acceso, rectificación, supresión, limitación del tratamiento y oposición, así como ejercer los demás derechos que resulten aplicables, escribiendo a contacto@bibliotecamexicana.org. También puede presentar una reclamación ante la autoridad búlgara de protección de datos."
      ],
      [
        "Comunicaciones comerciales",
        "El envío de este formulario no implica la suscripción a boletines informativos ni la autorización para recibir publicidad."
      ],
    ],
  },

  en: {
    title: "Privacy notice",
    subtitle: "Institutional correspondence",
    sections: [
      [
        "Data controller",
        "Casa de México Foundation in Bulgaria, registered in Bulgaria under identification number 208530554, based in Sofia. Contact: contacto@bibliotecamexicana.org."
      ],
      [
        "Personal data",
        "We process names, email addresses, language, subjects and correspondence contents, together with reference numbers and technical delivery records."
      ],
      [
        "Purpose and legal basis",
        "Personal data is processed to manage and respond to correspondence, follow up on proposals and protect the security of the contact form. Processing is based on the Foundation's legitimate interests under Article 6(1)(f) of the General Data Protection Regulation."
      ],
      [
        "Technology providers",
        "We use Supabase for data storage, Resend for email communications and Cloudflare Turnstile to prevent automated and abusive submissions. These services may involve processing technical and personal data."
      ],
      [
        "Retention",
        "Personal data is retained for as long as necessary to manage the correspondence and comply with applicable legal obligations."
      ],
      [
        "Your rights",
        "You may request access, rectification, erasure, restriction or objection to processing and exercise other applicable rights by contacting contacto@bibliotecamexicana.org. You may also lodge a complaint with the Bulgarian data protection authority."
      ],
      [
        "Marketing communications",
        "Submitting this form does not subscribe you to newsletters or authorise advertising communications."
      ],
    ],
  },

  bg: {
    title: "Уведомление за поверителност",
    subtitle: "Институционална кореспонденция",
    sections: [
      [
        "Администратор на лични данни",
        "Фондация „Каса де Мехико ен Булгария“, ЕИК 208530554, със седалище в София. Контакт: contacto@bibliotecamexicana.org."
      ],
      [
        "Лични данни",
        "Обработваме име, електронна поща, език, тема и съдържание на получената кореспонденция, както и референтни номера и технически записи за изпращане."
      ],
      [
        "Цел и правно основание",
        "Данните се обработват за управление на кореспонденцията, предоставяне на отговори, проследяване на предложения и осигуряване на сигурността на формуляра. Правното основание е легитимният интерес на фондацията съгласно член 6, параграф 1, буква е) от Общия регламент относно защитата на данните."
      ],
      [
        "Технологични доставчици",
        "Използваме Supabase за съхранение на данни, Resend за електронна кореспонденция и Cloudflare Turnstile за предотвратяване на автоматизирани злоупотреби. Тези услуги могат да включват обработване на технически и лични данни."
      ],
      [
        "Срок на съхранение",
        "Данните се съхраняват за необходимия период за обработване на кореспонденцията и изпълнение на приложимите законови задължения."
      ],
      [
        "Права",
        "Можете да упражните правата си на достъп, коригиране, изтриване, ограничаване и възражение срещу обработването, както и други приложими права, чрез contacto@bibliotecamexicana.org. Можете също да подадете жалба до Комисията за защита на личните данни."
      ],
      [
        "Маркетингови съобщения",
        "Изпращането на формуляра не представлява абонамент за информационни бюлетини или разрешение за получаване на рекламни съобщения."
      ],
    ],
  },
};

export default function PrivacyPage() {
  const [language, setLanguage] = useState<Language>("es");

  useEffect(() => {
    const lang = new URLSearchParams(
      window.location.search
    ).get("lang");

    if (lang === "es" || lang === "en" || lang === "bg") {
      const frame = requestAnimationFrame(() => {
        setLanguage(lang);
      });

      return () => cancelAnimationFrame(frame);
    }
  }, []);

  const notice = notices[language];

  return (
    <article
      lang={language}
      style={{
        maxWidth: 800,
        margin: "0 auto",
        padding: "60px 24px 80px",
        fontFamily: '"EB Garamond Variable", Georgia, serif',
        fontSize: 19,
        lineHeight: 1.65,
      }}
    >
      <div style={{
        display: "flex",
        gap: 20,
        justifyContent: "center",
        marginBottom: 35,
      }}>
        {(["es", "en", "bg"] as const).map(lang => (
          <button
            key={lang}
            type="button"
            aria-pressed={language === lang}
            onClick={() => setLanguage(lang)}
            style={{
              color: "#00513b",
              textDecoration:
                language === lang ? "underline" : "none",
              cursor: "pointer",
            }}
          >
            {lang === "es" ? "Español" :
             lang === "en" ? "English" : "Български"}
          </button>
        ))}
      </div>

      <header style={{
        textAlign: "center",
        borderBottom: "1px solid #a58c56",
        paddingBottom: 25,
        marginBottom: 35,
      }}>
        <h1 style={{
          fontSize: 44,
          color: "#00513b",
          lineHeight: 1.1,
        }}>
          {notice.title}
        </h1>
        <p>{notice.subtitle}</p>
        <small>BMB · v1.0 · 28.11.2026</small>
      </header>

      {notice.sections.map(([title, text]) => (
        <section key={title} style={{ marginBottom: 28 }}>
          <h2 style={{
            color: "#00513b",
            fontSize: 25,
            marginBottom: 8,
          }}>
            {title}
          </h2>
          <p>{text}</p>
        </section>
      ))}
    </article>
  );
}
