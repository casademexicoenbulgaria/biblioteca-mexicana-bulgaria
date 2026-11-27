"use client";

import { benefactorMessages } from "@/lib/i18n/benefactor";
import {
  benefactorTypes,
  recognitionModes,
} from "@/lib/donations/benefactor";

export type BenefactorDraft = {
  recognition: typeof recognitionModes[number];
  type: typeof benefactorTypes[number];
  displayName: string;
  email: string;
  publicConsent: boolean;
};

export default function BenefactorFields({
  language,
  value,
  onChange,
  disabled,
}: {
  language: "es" | "en" | "bg";
  value: BenefactorDraft;
  onChange: (value: BenefactorDraft) => void;
  disabled: boolean;
}) {
  const t = benefactorMessages[language];

  return (
    <fieldset
      className="bmb-benefactor"
      disabled={disabled}
    >
      <legend>{t.title}</legend>

      {recognitionModes.map((mode) => (
        <label
          key={mode}
          className="bmb-recognition-option"
        >
          <input
            type="radio"
            name="recognition"
            value={mode}
            checked={value.recognition === mode}
            onChange={() =>
              onChange({
                ...value,
                recognition: mode,
                publicConsent: false,
                ...(mode === "anonymous"
                  ? { displayName: "", email: "" }
                  : {}),
              })
            }
          />

          <span>
            <strong>{t[mode]}</strong>
            <small>{t[`${mode}Description`]}</small>
          </span>
        </label>
      ))}

      {value.recognition !== "anonymous" && (
        <>
          <label htmlFor="benefactor-type">
            {t.type}
          </label>

          <select
            id="benefactor-type"
            value={value.type}
            onChange={(e) =>
              onChange({
                ...value,
                type: e.target.value as BenefactorDraft["type"],
              })
            }
          >
            {benefactorTypes.map((type) => (
              <option key={type} value={type}>
                {t[type]}
              </option>
            ))}
          </select>

          <label htmlFor="benefactor-name">
            {t.name}
          </label>

          <input
            id="benefactor-name"
            type="text"
            value={value.displayName}
            minLength={2}
            maxLength={180}
            autoComplete="name"
            required
            onChange={(e) =>
              onChange({
                ...value,
                displayName: e.target.value,
              })
            }
          />

          <label htmlFor="benefactor-email">
            {t.email}
          </label>

          <input
            id="benefactor-email"
            type="email"
            value={value.email}
            autoComplete="email"
            maxLength={254}
            required
            onChange={(e) =>
              onChange({
                ...value,
                email: e.target.value,
              })
            }
          />

          {value.recognition === "public" && (
            <label className="bmb-benefactor-consent">
              <input
                type="checkbox"
                required
                checked={value.publicConsent}
                onChange={(e) =>
                  onChange({
                    ...value,
                    publicConsent: e.target.checked,
                  })
                }
              />
              <span>{t.consent}</span>
            </label>
          )}
        </>
      )}
    </fieldset>
  );
}
