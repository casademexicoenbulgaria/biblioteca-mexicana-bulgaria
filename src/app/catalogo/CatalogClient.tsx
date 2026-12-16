"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import styles from "./catalog.module.css";

type Edition = {
  edition_id: string;
  isbn13: string;
  title: string;
  author: string | null;
  publisher: string | null;
  publication_year: number | null;
  page_count: number | null;
  collection_status: string;
  cover_url?: string | null;
};

function BookCover({
  book,
  index
}: {
  book: Edition;
  index: number;
}) {
  const [failedUrl, setFailedUrl] =
    useState<string | null>(null);

  const url = book.cover_url;

  const valid = typeof url === "string" &&
    url.startsWith(
      "https://images.isbndb.com/covers/"
    ) &&
    failedUrl !== url;

  return (
    <div
      className={styles.cover}
      data-tone={index % 4}
    >
      {valid ? (
        <img
          className={styles.originalCover}
          src={url}
          alt={`Portada de ${book.title}`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <>
          <span>LETRAS MEXICANAS</span>
          <strong>{book.title}</strong>
          <em>{book.author}</em>
          <small>MÉXICO / BULGARIA</small>
        </>
      )}
    </div>
  );
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export default function CatalogClient() {
  const [editions, setEditions] = useState<Edition[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(24);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch("/api/catalogo", {
          signal: controller.signal
        });

        if (!response.ok) {
          throw new Error("No disponible");
        }

        const data = await response.json();

        if (!Array.isArray(data.editions)) {
          throw new Error("Respuesta incorrecta");
        }

        setEditions(data.editions);
      } catch {
        if (!controller.signal.aborted) {
          setError(
            "El catálogo no está disponible en este momento. Inténtalo nuevamente."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    const terms = normalize(query).split(/\s+/).filter(Boolean);

    return editions.filter((book) => {
      const content = normalize(
        [
          book.title,
          book.author,
          book.isbn13,
          book.publisher
        ].filter(Boolean).join(" ")
      );

      return terms.every((term) => content.includes(term));
    }).sort((a, b) =>
      Number(Boolean(b.cover_url)) -
      Number(Boolean(a.cover_url))
    );
  }, [editions, query]);

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <nav className={styles.masthead}>
          <Link href="/">Biblioteca Mexicana en Bulgaria</Link>
          <span>México · Bulgaria</span>
        </nav>

        <header className={styles.hero}>
          <p className={styles.kicker}>
            Colección en construcción
          </p>

          <h1>
            El universo de las
            <em> letras mexicanas.</em>
          </h1>

          <p className={styles.intro}>
            Descubre las obras que aspiramos a incorporar
            a nuestro acervo permanente. Un patrimonio
            literario mexicano que construimos entre todos.
          </p>
        </header>

        <section aria-label="Consulta bibliográfica">
          <div className={styles.searchArea}>
            <label htmlFor="catalog-search">
              Explora nuestra selección bibliográfica
            </label>

            <input
              id="catalog-search"
              type="search"
              value={query}
              placeholder="Buscar por título, autor o ISBN…"
              onChange={(event) => {
                setQuery(event.target.value);
                setVisible(24);
              }}
            />

            {!loading && !error && (
              <p className={styles.count} aria-live="polite">
                {filtered.length} de {editions.length} ediciones
              </p>
            )}
          </div>

          {loading && (
            <p role="status" className={styles.message}>
              Consultando el catálogo bibliográfico…
            </p>
          )}

          {error && (
            <div role="alert" className={styles.message}>
              <p>{error}</p>
              <button onClick={() => window.location.reload()}>
                Volver a intentar
              </button>
            </div>
          )}

          {!loading && !error && filtered.length === 0 && (
            <p className={styles.message}>
              No se encontraron ediciones para esta búsqueda.
            </p>
          )}

          <div className={styles.grid}>
            {filtered.slice(0, visible).map((book, index) => (
              <article
                key={book.edition_id}
                className={styles.book}
              >
                <BookCover book={book} index={index} />

                <div className={styles.bookInfo}>
                  <p className={styles.author}>
                    {book.author || "Autor pendiente de confirmar"}
                  </p>

                  <h2>{book.title}</h2>

                  <p className={styles.metadata}>
                    {[
                      book.publisher,
                      book.publication_year,
                      book.page_count
                        ? `${book.page_count} páginas`
                        : null
                    ].filter(Boolean).join(" · ")}
                  </p>

                  <p className={styles.isbn}>
                    ISBN {book.isbn13}
                  </p>

                  <p className={styles.status}>
                    Candidato a incorporación
                  </p>
                </div>
              </article>
            ))}
          </div>

          {visible < filtered.length && (
            <div className={styles.more}>
              <button
                onClick={() => setVisible((v) => v + 24)}
              >
                Descubrir más obras
              </button>
            </div>
          )}
        </section>

        <footer className={styles.footer}>
          <p>
            Las fichas corresponden a ediciones
            seleccionadas para su posible incorporación.
            No acreditan existencias físicas ni disponibilidad
            comercial.
          </p>
          <p>
            Las portadas editoriales disponibles se muestran
            mediante nuestro colaborador bibliográfico ISBNdb.
            Las demás son composiciones tipográficas CMB.
          </p>
          <Link href="/">Volver a la Biblioteca</Link>
        </footer>
      </div>
    </main>
  );
}
