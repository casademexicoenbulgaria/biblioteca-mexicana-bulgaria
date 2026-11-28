"use client";

import { useState, useEffect } from "react";

type Language = "es" | "en" | "bg";

const notices = {
  "es": {
    "title": "Condiciones de donación",
    "subtitle": "Biblioteca Mexicana en Bulgaria",
    "sections": [
      [
        "1. Institución beneficiaria",
        "Las aportaciones se realizan a favor de la Fundación Casa de México en Bulgaria, inscrita en Bulgaria con EIK 208530554, con sede en Sofía. Contacto: contacto@bibliotecamexicana.org."
      ],
      [
        "2. Naturaleza de la aportación",
        "La donación constituye una aportación voluntaria destinada a apoyar la creación, consolidación y desarrollo de la Biblioteca Mexicana en Bulgaria. No constituye una compraventa ni genera un derecho de propiedad sobre las obras adquiridas."
      ],
      [
        "3. Destino de los recursos",
        "Los recursos podrán destinarse a la adquisición, transporte, catalogación, conservación y almacenamiento de obras, así como al mobiliario, infraestructura y demás necesidades vinculadas al desarrollo de la Biblioteca."
      ],
      [
        "4. Procesamiento de pagos",
        "Los pagos se procesan mediante Stripe en euros o pesos mexicanos, según la moneda seleccionada. La entidad emisora de la tarjeta podrá aplicar sus propias comisiones o tipos de cambio."
      ],
      [
        "5. Reconocimiento al benefactor",
        "El benefactor podrá elegir una aportación con reconocimiento privado, público o anónimo. La publicación de su nombre requerirá consentimiento expreso. Las aportaciones anónimas no generan un reconocimiento personalizado."
      ],
      [
        "6. Documento de reconocimiento",
        "Una vez confirmado el pago, se iniciará automáticamente la emisión y envío electrónico del reconocimiento correspondiente. Este documento tiene carácter institucional y honorífico y no constituye por sí mismo un comprobante fiscal."
      ],
      [
        "7. Errores y devoluciones",
        "Las solicitudes relacionadas con pagos duplicados, errores o transacciones no autorizadas deberán dirigirse a contacto@bibliotecamexicana.org. Serán examinadas individualmente, sin perjuicio de los derechos reconocidos por la legislación aplicable."
      ],
      [
        "8. Protección de datos personales",
        "La Fundación tratará los datos identificativos, de contacto, aportación y aceptación de condiciones necesarios para gestionar la donación y emitir el reconocimiento. El tratamiento se fundamenta, según corresponda, en la gestión de la relación de donación, el cumplimiento de obligaciones legales y el interés legítimo en garantizar la seguridad y prevenir fraudes. La publicación del nombre se fundamenta en el consentimiento, que podrá retirarse."
      ],
      [
        "9. Proveedores y conservación",
        "Intervienen proveedores tecnológicos como Stripe, Supabase, Vercel y Resend. Los datos se conservarán durante el periodo necesario para gestionar la donación, acreditar su realización y cumplir las obligaciones legales aplicables. La Fundación no recibe ni almacena el número completo de la tarjeta ni su código de seguridad."
      ],
      [
        "10. Derechos y comunicaciones",
        "El interesado podrá ejercer sus derechos de protección de datos escribiendo a contacto@bibliotecamexicana.org y presentar una reclamación ante la autoridad competente de protección de datos. La donación no implica la suscripción automática a comunicaciones promocionales."
      ],
      [
        "11. Aceptación",
        "La aceptación expresa de estas condiciones y su versión quedarán registradas junto con la operación. Las modificaciones posteriores no alterarán retroactivamente las condiciones aceptadas."
      ]
    ]
  },
  "en": {
    "title": "Donation terms",
    "subtitle": "Mexican Library in Bulgaria",
    "sections": [
      [
        "1. Beneficiary institution",
        "Contributions are made to the Casa de México Foundation in Bulgaria, registered in Bulgaria under UIC 208530554, based in Sofia. Contact: contacto@bibliotecamexicana.org."
      ],
      [
        "2. Nature of the contribution",
        "A donation is a voluntary contribution supporting the establishment, consolidation and development of the Mexican Library in Bulgaria. It does not constitute a purchase or confer ownership of the acquired works."
      ],
      [
        "3. Use of funds",
        "Funds may support the acquisition, transportation, cataloguing, preservation and storage of works, as well as furniture, infrastructure and other needs associated with the development of the Library."
      ],
      [
        "4. Payment processing",
        "Payments are processed through Stripe in euros or Mexican pesos, according to the selected currency. Card issuers may apply their own charges or exchange rates."
      ],
      [
        "5. Benefactor recognition",
        "Benefactors may choose private recognition, public recognition or an anonymous contribution. Publication of their name requires express consent. Anonymous contributions do not generate personalised certificates."
      ],
      [
        "6. Certificate of recognition",
        "Following payment confirmation, the issuance and electronic dispatch of the corresponding certificate will be initiated automatically. The certificate is institutional and honorary and does not in itself constitute a tax receipt."
      ],
      [
        "7. Errors and refunds",
        "Requests concerning duplicate payments, errors or unauthorised transactions should be addressed to contacto@bibliotecamexicana.org. They will be examined individually, without prejudice to rights under applicable law."
      ],
      [
        "8. Personal data protection",
        "The Foundation processes identification, contact, contribution and acceptance records necessary to administer donations and issue certificates. Processing is based, as applicable, on administering the donation relationship, compliance with legal obligations and legitimate interests in security and fraud prevention. Publication of names is based on consent, which may be withdrawn."
      ],
      [
        "9. Providers and retention",
        "Technology providers include Stripe, Supabase, Vercel and Resend. Data is retained for the period necessary to administer and document donations and comply with applicable legal obligations. The Foundation does not receive or store full card numbers or card security codes."
      ],
      [
        "10. Rights and communications",
        "Data subjects may exercise their data protection rights by contacting contacto@bibliotecamexicana.org and may lodge a complaint with the competent data protection authority. Donations do not automatically subscribe donors to promotional communications."
      ],
      [
        "11. Acceptance",
        "Express acceptance of these terms and their version will be recorded with the transaction. Subsequent amendments will not retroactively alter the accepted terms."
      ]
    ]
  },
  "bg": {
    "title": "Условия за дарение",
    "subtitle": "Мексиканска библиотека в България",
    "sections": [
      [
        "1. Организация получател",
        "Даренията се предоставят на Фондация „Каса де Мехико ен Булгария“, регистрирана в България с ЕИК 208530554, със седалище в София. Контакт: contacto@bibliotecamexicana.org."
      ],
      [
        "2. Характер на дарението",
        "Дарението е доброволен принос за създаването, укрепването и развитието на Мексиканската библиотека в България. То не представлява покупко-продажба и не предоставя право на собственост върху придобитите произведения."
      ],
      [
        "3. Предназначение на средствата",
        "Средствата могат да се използват за придобиване, транспорт, каталогизиране, опазване и съхранение на произведения, както и за обзавеждане, инфраструктура и други нужди, свързани с развитието на библиотеката."
      ],
      [
        "4. Обработване на плащанията",
        "Плащанията се обработват чрез Stripe в евро или мексикански песос според избраната валута. Издателят на картата може да прилага свои такси или обменни курсове."
      ],
      [
        "5. Признание за дарителя",
        "Дарителят може да избере лично или публично признание, или анонимно дарение. Публикуването на името му изисква изрично съгласие. За анонимните дарения не се издава персонализирана грамота."
      ],
      [
        "6. Грамота за признателност",
        "След потвърждаване на плащането автоматично започва издаването и електронното изпращане на съответната грамота. Документът има институционален и почетен характер и сам по себе си не представлява данъчен документ."
      ],
      [
        "7. Грешки и възстановяване на суми",
        "Исканията относно дублирани плащания, грешки или неразрешени операции се изпращат на contacto@bibliotecamexicana.org. Те се разглеждат индивидуално, без да се засягат правата съгласно приложимото законодателство."
      ],
      [
        "8. Защита на личните данни",
        "Фондацията обработва идентификационни данни, данни за контакт, дарения и приемане на условията, необходими за администриране на дарението и издаване на грамота. Основанията за обработване са, според случая, управлението на дарителското правоотношение, изпълнението на законови задължения и легитимният интерес за сигурност и предотвратяване на измами. Публикуването на името се основава на съгласие, което може да бъде оттеглено."
      ],
      [
        "9. Доставчици и съхранение",
        "Използват се технологични доставчици като Stripe, Supabase, Vercel и Resend. Данните се съхраняват за необходимия период за администриране и документиране на дарението и изпълнение на приложимите законови задължения. Фондацията не получава и не съхранява пълния номер на картата или нейния код за сигурност."
      ],
      [
        "10. Права и съобщения",
        "Субектите на данни могат да упражнят правата си чрез contacto@bibliotecamexicana.org и да подадат жалба до компетентния орган за защита на личните данни. Дарението не води до автоматичен абонамент за рекламни съобщения."
      ],
      [
        "11. Приемане",
        "Изричното приемане на настоящите условия и тяхната версия се регистрират заедно с операцията. Последващи изменения не променят със задна дата вече приетите условия."
      ]
    ]
  }
};

export default function DonationTermsPage() {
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
        <small>BMB · v1.1 · 28.11.2026</small>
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
