"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import styles from "./FeaturedBookCarousel.module.css";

type FeaturedBook = {
  isbn13: string;
  title: string;
  author: string | null;
  cover_url: string;
  publisher: string | null;
  publication_year: number | null;
  suggested_donation_eur_minor?: number | null;
  suggested_donation_mxn_minor?: number | null;
};

function isOpenLibraryCover(url: string, isbn: string) {
  return url === `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false` ||
    url === `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false` ||
    /^https:\/\/covers\.openlibrary\.org\/b\/(?:id\/[1-9][0-9]*|olid\/OL[0-9]+M)-[ML]\.jpg\?default=false$/.test(url);
}

function hasApprovedCover(url: string, isbn: string) {
  return url.startsWith("https://images.isbndb.com/covers/") || isOpenLibraryCover(url, isbn);
}

export default function FeaturedBookCarousel() {
  const [loading, setLoading] = useState(true);
  const [books, setBooks] = useState<FeaturedBook[]>([]);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/catalogo", { signal: controller.signal });
        if (!response.ok) return;
        const data = await response.json();
        if (!Array.isArray(data.editions)) return;
        const seen = new Set<string>();
        const approved = data.editions.filter((book: FeaturedBook) => {
          if (!book || !/^[0-9]{13}$/.test(book.isbn13) ||
            typeof book.title !== "string" ||
            typeof book.cover_url !== "string" ||
            !hasApprovedCover(book.cover_url, book.isbn13) ||
            seen.has(book.isbn13)) return false;
          seen.add(book.isbn13);
          return true;
        });
        // Shuffle once per visit, without repeats until the full selection has rotated.
        for (let i = approved.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [approved[i], approved[j]] = [approved[j], approved[i]];
        }
        if (!controller.signal.aborted) setBooks(approved);
      } catch {
        // The landing page remains available even if the catalogue is offline.
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  const available = useMemo(() => books.filter(book => !failed.includes(book.isbn13)), [books, failed]);

  useEffect(() => {
    if (available.length < 2 || paused || reducedMotion || interacting) return;
    const timer = window.setInterval(() => setIndex(value => (value + 1) % available.length), 7000);
    return () => window.clearInterval(timer);
  }, [available.length, paused, reducedMotion, interacting]);

  if (!available.length) return (
    <section className={styles.section} aria-label="Libros destacados de la Biblioteca">
      <div className={styles.empty}>
        {loading ? <p role="status">Cargando libros destacados…</p> : <Link className={styles.catalog} href="/catalogo">Explorar el catálogo de libros →</Link>}
      </div>
    </section>
  );
  const position = index % available.length;
  const book = available[position];
  const move = (offset: number) => {
    setIndex(value => (value + offset + available.length) % available.length);
  };

  return (
    <section className={styles.section} aria-label="Libros destacados de la Biblioteca"
      onFocusCapture={event => setInteracting(event.target.matches(":focus-visible"))}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false);
      }}>
      <div className={styles.inner}>
        <Link href={`/catalogo#isbn-${book.isbn13}`} className={styles.coverLink}
          aria-label={`Ver ficha de ${book.title}`}>
          <img key={book.isbn13} src={book.cover_url} alt={`Portada de ${book.title}`}
            referrerPolicy="no-referrer" decoding="async"
            onError={() => setFailed(values => values.includes(book.isbn13) ? values : [...values, book.isbn13])} />
        </Link>
        <div className={styles.info}>
          <p className={styles.kicker}>Libro destacado</p>
          <div className={styles.bookInfo} aria-live={paused || interacting ? "polite" : "off"}>
            <h2>{book.title}</h2>
            <p className={styles.author}>{book.author || "Autor pendiente de confirmar"}</p>
            <p className={styles.meta}>{[book.publisher, book.publication_year, `ISBN ${book.isbn13}`].filter(Boolean).join(" · ")}</p>
          </div>
          <div className={styles.links}>
            <Link href={`/donar?isbn=${book.isbn13}`} className={styles.donate}>Donar este libro</Link>
            <Link href={`/catalogo#isbn-${book.isbn13}`} className={styles.details}>Ver ficha</Link>
          </div>
          <p className={styles.note}>Consulta el importe del libro y elige cuánto donar.</p>
          {isOpenLibraryCover(book.cover_url, book.isbn13) && <p className={styles.note}>Portada: <a href={`https://openlibrary.org/isbn/${book.isbn13}`} target="_blank" rel="noopener noreferrer">Open Library</a></p>}
          {available.length > 1 && (
            <div className={styles.controls}>
              <button type="button" onClick={() => move(-1)} aria-label="Libro anterior">←</button>
              <span aria-label="Posición">{position + 1} / {available.length}</span>
              <button type="button" onClick={() => move(1)} aria-label="Libro siguiente">→</button>
              {!reducedMotion && <button type="button" onClick={() => setPaused(value => !value)}>{paused ? "Reanudar" : "Pausar"}</button>}
            </div>
          )}
          <Link href="/catalogo" className={styles.catalog}>Explorar todos los libros →</Link>
        </div>
      </div>
    </section>
  );
}
