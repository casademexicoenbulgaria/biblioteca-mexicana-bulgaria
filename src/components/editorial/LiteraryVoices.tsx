"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { literaryVoices } from
  "@/data/editorial/literary-voices";

const rows = [
  literaryVoices.filter((_, i) => i % 2 === 0),
  literaryVoices.filter((_, i) => i % 2 === 1),
];

export default function LiteraryVoices() {
  const [paused, setPaused] = useState(false);
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    const node = section.current;
    if (!node) return;

    const resize = () => {
      node.querySelectorAll<HTMLElement>(
        ".bmb-voices-track"
      ).forEach((track) => {
        const group =
          track.querySelector<HTMLElement>(
            ".bmb-voices-group"
          );

        if (!group) return;

        const seconds = group.scrollWidth / 65;

        track.style.setProperty(
          "--duration",
          `${Math.max(1, seconds)}s`
        );
      });
    };

    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(node);

    node.querySelectorAll(".bmb-voices-group")
      .forEach((group) => observer.observe(group));

    document.fonts.ready.then(resize);

    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={section}
      id="letras"
      className="bmb-voices bmb-voices-v3"
      aria-label="Voces de la literatura mexicana"
      data-paused={paused}
    >
      <div className="bmb-shell">
        <div className="bmb-voices-heading">
          <span>
            Voces de México
          </span>

          <div className="bmb-voices-actions"><Link href="/autores">Conocer a los escritores <span aria-hidden="true">→</span></Link>
          <button
            type="button"
            className="bmb-voices-control"
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
          >
            {paused ? "Reanudar" : "Pausar"}
          </button></div>
        </div>
      </div>

      <div className="bmb-voices-accessible">
        <ul>
          {literaryVoices.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      </div>

      {rows.map((row, index) => (
        <div
          key={index}
          className="bmb-voices-window"
          aria-hidden="true"
        >
          <div
            className={
              "bmb-voices-track " +
              (index === 1 ? "bmb-voices-reverse" : "")
            }
          >
            {[0, 1].map((group) => (
              <div
                key={group}
                className="bmb-voices-group"
                data-copy={group}
              >
                {row.map((voice) => (
                  <span key={voice}>
                    {voice}
                    <i>·</i>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="bmb-shell">
        <p className="bmb-voices-note">
          Una tradición literaria sin fronteras.
        </p>
      </div>
    </section>
  );
}
