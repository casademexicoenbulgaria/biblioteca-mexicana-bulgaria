import { referencePrices } from "@/lib/reference-prices";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { publicBooks, publicBookDescription, bookPath, authorizedCover, SITE } from "@/lib/public-book-seo";
import { features } from "@/config/features";
import styles from "../../catalogo/catalog.module.css";
const editorialTopics = [
  {pattern:/amado nervo|elevaci[oó]n|en paz/i,slug:"amado-nervo",title:"Amado Nervo: una vida en palabras"},
  {pattern:/posada|calavera garbancera/i,slug:"jose-guadalupe-posada",title:"José Guadalupe Posada: el humor como documento"},
  {pattern:/gonz[aá]lez camarena|bellas artes|muralismo/i,slug:"jorge-gonzalez-camarena",title:"Jorge González Camarena y La Patria"},
  {pattern:/guanajuato/i,slug:"guanajuato-ciudad-de-la-plata",title:"Guanajuato: la ciudad de la plata"},
  {pattern:/oaxaca|zapotec|monte alb[aá]n/i,slug:"monte-alban-oaxaca",title:"Oaxaca: Monte Albán y la historia zapoteca"},
  {pattern:/ma[ií]z|gastronom[ií]a|cocina mexicana/i,slug:"maiz-cocina-mexicana",title:"El maíz: de la parcela a la mesa"},
];
type Props = {params:Promise<{isbn:string}>};
async function findBook(isbn:string) {
  if (!/^[0-9]{13}$/.test(isbn)) return undefined;
  return (await publicBooks()).find(b=>b.isbn13===isbn);
}
export async function generateMetadata({params}:Props):Promise<Metadata> {
  const {isbn}=await params;
  const book=await findBook(isbn);
  if (!book) return {title:"Ficha no disponible",robots:{index:false,follow:false}};
  const description=[book.title,book.author,book.publisher,"ISBN "+book.isbn13,"Ficha bibliográfica de la Biblioteca Mexicana en Bulgaria."].filter(Boolean).join(" · ");
  const cover=authorizedCover(book.cover_url);
  return {title:book.title+(book.author?" — "+book.author:""),description,alternates:{canonical:SITE+bookPath(isbn)},robots:{index:features.searchIndexing,follow:features.searchIndexing},openGraph:{title:book.title,description,url:SITE+bookPath(isbn),...(cover?{images:[cover]}:{})}};
}
async function Detail({params}:Props) {
  const {isbn}=await params;
  const book=await findBook(isbn);
  if (!book) notFound();
  const cover=authorizedCover(book.cover_url);
  const description=await publicBookDescription(isbn);
  const structured={"@context":"https://schema.org","@type":"Book",name:book.title,isbn:book.isbn13,...(book.author?{author:{"@type":"Person",name:book.author}}:{}),...(book.publisher?{publisher:{"@type":"Organization",name:book.publisher}}:{}),...(book.publication_year?{datePublished:String(book.publication_year)}:{}),...(book.page_count?{numberOfPages:book.page_count}:{}),...(cover?{image:cover}:{}),...(description?{description}:{}),url:SITE+bookPath(isbn)};
  const recommendation=editorialTopics.find(t=>t.pattern.test([book.title,book.author].filter(Boolean).join(" ")));
  const fields=[["Autor",book.author],["ISBN-13",book.isbn13],["Editorial",book.publisher],["Año de publicación",book.publication_year],["Páginas",book.page_count]];
  return <section className={styles.detailPage} aria-labelledby="book-title">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured).replace(/</g,"\\u003c")}} />
    <Link href="/catalogo" className={styles.backLink}>Volver al catálogo</Link>
    <div className={styles.detailGrid}>
      <div className={styles.detailCover}><div className={styles.cover}>
        {cover?<img className={styles.originalCover} src={cover} alt={"Portada de "+book.title} decoding="async" referrerPolicy="no-referrer"/>:<><span>LETRAS MEXICANAS</span><strong>{book.title}</strong><em>{book.author}</em><small>Portada no disponible</small></>}
      </div></div>
      <div><p className={styles.kicker}>Ficha bibliográfica</p><h1 id="book-title">{book.title}</h1>
        <dl className={styles.detailFields}>{fields.map(([label,value])=><div key={String(label)}><dt>{label}</dt><dd>{value??"No disponible"}</dd></div>)}</dl>
        {description&&<section aria-labelledby="sobre-libro"><h2 id="sobre-libro">Sobre el libro</h2><p className={styles.detailNote}>{description}</p></section>}
        {referencePrices[isbn] && <p style={{fontSize:"0.95rem",lineHeight:1.5,margin:"0.75rem 0"}}>Precio de referencia: <strong>{referencePrices[isbn].label} MXN</strong> · <a href={referencePrices[isbn].url} target="_blank" rel="noopener noreferrer">Porrúa</a><small style={{display:"block",color:"#666"}}>Precio comunicado el 2 de enero de 2027; sujeto a cambios.</small></p>}<p className={styles.status}>Candidato a incorporación</p>
        <Link className="bmb-donate" href={"/donar?isbn="+isbn}>Donar este libro</Link>
        <p className={styles.detailNote}>Esta ficha no acredita existencias físicas, acceso al texto completo ni disponibilidad comercial. La portada se muestra cuando está autorizada y disponible.</p>
        <Link href={"/catalogo#isbn-"+isbn}>Consultar ficha completa y obras relacionadas</Link>
        <section style={{marginTop:24,borderTop:"1px solid currentColor",paddingTop:16}}>
          <h2>Lecturas en HUELLAS</h2>
          {recommendation?<a href={"/huellas/difusion/es/"+recommendation.slug+".html?utm_source=biblioteca"}>{recommendation.title}</a>:<a href="/huellas/difusion/es/index.html?utm_source=biblioteca">Descubrir la revista cultural de México y Bulgaria</a>}
        </section>
      </div>
    </div>
  </section>;
}
export default function BookPage({params}:Props) {
  return <main className={styles.page}><div className={styles.container}><Suspense fallback={<p role="status">Consultando ficha bibliográfica…</p>}><Detail params={params}/></Suspense></div></main>;
}
