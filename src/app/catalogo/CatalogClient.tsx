"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { referencePrices } from "@/lib/reference-prices";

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
  suggested_donation_eur_minor?: number | null;
  suggested_donation_mxn_minor?: number | null;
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
    (url.startsWith("https://images.isbndb.com/covers/") ||
      url.startsWith("https://aexqgdklehdueqnztsnu.supabase.co/storage/v1/object/public/library-covers-public/")) &&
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
          <small>Portada no disponible</small>
        </>
      )}
    </div>
  );
}

function isbnFromHash(hash: string): string | null {
  const match = /^#isbn-([0-9]{13})$/.exec(hash);
  return match ? match[1] : null;
}

type RelatedWork = {key:string;kind:string;title:string;year:string;description:string;sources:{org:string;url:string}[]};
const relatedKinds: Record<string,string> = {film:"Película",tv_series:"Serie de televisión",ballet:"Ballet",book:"Libro",theatre:"Teatro",artwork:"Obra de arte"};
function BookDetail({ book }: { book: Edition }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [synopsis, setSynopsis] = useState<{isbn:string; text:string} | null>(null);
  const [related, setRelated] = useState<{isbn:string; items:RelatedWork[]} | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const isbn = book.isbn13;
    async function readSynopsis() {
      try {
        const response = await fetch(`/api/sinopsis?isbn=${encodeURIComponent(isbn)}`, {signal:controller.signal, cache:"no-store"});
        if(!response.ok) return;
        const data = await response.json();
        if(!controller.signal.aborted) {
          if(typeof data.description === "string" && data.description.trim()) setSynopsis({isbn,text:data.description});
          if(Array.isArray(data.related)) setRelated({isbn,items:data.related.filter((r:RelatedWork)=>typeof r.key==="string"&&typeof r.title==="string"&&typeof r.description==="string"&&Array.isArray(r.sources)).slice(0,12)});
        }
      } catch { /* Missing contextual text never blocks the book detail. */ }
    }
    void readSynopsis();
    return () => controller.abort();
  }, [book.isbn13]);

  useEffect(() => {
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [book.isbn13]);

  const fields: [string, string | number | null][] = [
    ["Autor", book.author],
    ["ISBN-13", book.isbn13],
    ["Editorial", book.publisher],
    ["Año de publicación", book.publication_year],
    ["Páginas", book.page_count]
  ];

  return (
    <section className={styles.detailPage} aria-labelledby="book-title">
      <a href="#catalogo" className={styles.backLink}>Volver al catálogo</a>
      <div className={styles.detailGrid}>
        <div className={styles.detailCover}>
          <BookCover book={book} index={0} />
        </div>
        <div>
          <p className={styles.kicker}>Ficha bibliográfica</p>
          <h1 id="book-title" ref={heading} tabIndex={-1}>{book.title}</h1>
          <dl className={styles.detailFields}>
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value ?? "No disponible"}</dd>
              </div>
            ))}
          </dl>
          {synopsis?.isbn === book.isbn13 && <section aria-labelledby="book-synopsis-title" style={{margin:"1.4rem 0", borderTop:"1px solid #a58c5680",paddingTop:"1rem"}}><h2 id="book-synopsis-title" style={{fontWeight:500,fontSize:"1.35rem",marginBottom:".5rem"}}>Sobre el libro</h2><p className={styles.detailNote}>{synopsis.text}</p></section>}
          {referencePrices[book.isbn13] && <p style={{fontSize:"0.95rem",lineHeight:1.5,margin:"0.75rem 0"}}>Precio de referencia: <strong>{referencePrices[book.isbn13].label} MXN</strong> · <a href={referencePrices[book.isbn13].url} target="_blank" rel="noopener noreferrer">Porrúa</a><small style={{display:"block",color:"#666"}}>Precio comunicado el 2 de enero de 2027; sujeto a cambios.</small></p>}<p className={styles.status}>Candidato a incorporación</p>
          <Link className="bmb-donate" href={`/donar?isbn=${book.isbn13}`}>Donar este libro{typeof book.suggested_donation_mxn_minor === "number" && book.suggested_donation_mxn_minor > 0 ? ` · ${new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", currencyDisplay: "code" }).format(book.suggested_donation_mxn_minor / 100)}` : ""}{typeof book.suggested_donation_eur_minor === "number" && book.suggested_donation_eur_minor > 0 ? ` · ${new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(book.suggested_donation_eur_minor / 100)}` : ""}</Link>
          <p>Importe sugerido, cuando disponible, incluye la aportación logística. Puedes elegir otra cantidad.</p>
          <p className={styles.detailNote}>
            Esta ficha no acredita existencias físicas, acceso al texto completo
            ni disponibilidad comercial. La portada editorial se muestra
            únicamente cuando está autorizada y disponible.
          </p>
          {related?.isbn === book.isbn13 && related.items.length > 0 && (
            <section aria-labelledby="book-related-title" style={{margin:"1.6rem 0",borderTop:"1px solid #a58c5680",paddingTop:"1rem"}}>
              <h2 id="book-related-title" style={{fontWeight:500,fontSize:"1.35rem",marginBottom:".8rem"}}>Obras relacionadas</h2>
              <ul style={{listStyle:"none",padding:0,margin:0}}>
                {related.items.map(work=>(
                  <li key={work.key} style={{padding:".7rem 0",borderBottom:"1px solid #a58c5630"}}>
                    <p className={styles.detailNote} style={{margin:0}}>{relatedKinds[work.kind] || "Obra"} · {work.year}</p>
                    <h3 style={{fontWeight:600,fontSize:"1.05rem",margin:".2rem 0"}}>{work.title}</h3>
                    <p className={styles.detailNote} style={{margin:".3rem 0"}}>{work.description}</p>
                    <p style={{fontSize:".8rem",margin:".3rem 0"}}>{work.sources.filter(s=>typeof s.url==="string"&&s.url.startsWith("https://")).map((s,i)=><span key={s.url}>{i>0?" · ":""}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.org}</a></span>)}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </section>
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
  const [selectedIsbn, setSelectedIsbn] = useState<string | null>(null);

  useEffect(() => {
    const syncHash = () => setSelectedIsbn(isbnFromHash(window.location.hash));
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const selectedBook = selectedIsbn
    ? editions.find((book) => book.isbn13 === selectedIsbn)
    : undefined;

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

        {selectedIsbn ? (
          loading ? (
            <p role="status" className={styles.message}>Consultando ficha bibliográfica…</p>
          ) : error ? (
            <div role="alert" className={styles.message}>
              <p>{error}</p>
              <a href="#catalogo">Volver al catálogo</a>
            </div>
          ) : selectedBook ? (
            <BookDetail book={selectedBook} />
          ) : (
            <div className={styles.message}>
              <h1>Ficha no disponible</h1>
              <p>Esta edición no forma parte del catálogo público.</p>
              <a href="#catalogo">Volver al catálogo</a>
            </div>
          )
        ) : (
          <>
        <header className={styles.hero} id="catalogo">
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
                <a className={styles.bookLink} href={`/libro/${book.isbn13}`} onClick={(event) => { if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) { event.preventDefault(); window.location.hash = `isbn-${book.isbn13}`; } }} aria-label={`Ver ficha de ${book.title}, ISBN ${book.isbn13}`}>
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
                  {referencePrices[book.isbn13] && <p className={styles.metadata}>Referencia: {referencePrices[book.isbn13].label} MXN</p>}<span className={styles.viewDetail}>Ver ficha bibliográfica</span>
                </div>
                </a>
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
          </>
        )}

        <footer className={styles.footer}>
          <p>
            Las fichas corresponden a ediciones
            seleccionadas para su posible incorporación.
            No acreditan existencias físicas ni disponibilidad
            comercial.
          </p>
          <p>
            Las portadas editoriales disponibles se muestran
            mediante ISBNdb y fuentes editoriales autorizadas.
            Cuando no hay portada disponible se muestra una ficha tipográfica, no una portada original.
          </p>
          <Link href="/">Volver a la Biblioteca</Link>
        </footer>
      </div>
    </main>
  );
}
