import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findArticle, isContextPreview } from "../../../lib/cmb-cultural-context";
import styles from "../../catalogo/catalog.module.css";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({params}:Props):Promise<Metadata>{
  const {slug}=await params;
  const article=findArticle(slug,isContextPreview);
  return {title:article?.title??"Contexto cultural",robots: {index:article?.review==="approved_public"&&!isContextPreview,follow:article?.review==="approved_public"&&!isContextPreview}};
}
export default async function CulturalContext({params}:Props){
  const {slug}=await params;
  const article=findArticle(slug,isContextPreview);
  if(!article) notFound();
  return <main className={styles.page}><div className={styles.container}>
    <nav className={styles.masthead}><Link href="/catalogo">Biblioteca Mexicana en Bulgaria</Link><span>México · Bulgaria</span></nav>
    <article className={styles.detailPage} style={{maxWidth:"760px",margin:"auto"}}>
      <p className={styles.kicker}>Conocer México a través de sus letras</p>
      <h1 style={{fontFamily:"var(--bmb-serif, Georgia, serif)",fontSize:"clamp(34px,5vw,58px)",lineHeight:1.08}}>{article.title}</h1>
      {article.review!=="approved_public"&&<p className={styles.detailNote}>Vista previa editorial · Pendiente de validación y autorización.</p>}
      {article.paragraphs.map((p,i)=><p key={i} style={{margin:"1.2em 0",fontSize:"1.1rem",lineHeight:1.65}}>{p.interpretation&&<em>Perspectiva cultural: </em>}{p.text} {p.sources.map(id=>{const s=article.sources.find(x=>x.id===id);return s?<a key={id} href={s.url} style={{textDecoration:"underline",fontSize:".8em"}}>[{s.label}] </a>:null;})}</p>)}
      <section className={styles.contextSection}><h2>Fuentes</h2><ul>{article.sources.map(s=><li key={s.id}><a href={s.url}>{s.label}</a></li>)}</ul></section>
      <section className={styles.contextSection}><h2>Seguir explorando</h2><ul>{article.related.map(slug=>findArticle(slug,isContextPreview)).filter(a=>a!==undefined).map(a=><li key={a.slug}><Link href={"/contexto/"+a.slug}>{a.title}</Link></li>)}</ul></section>
      <Link href="/catalogo">Volver a la Biblioteca</Link>
    </article>
  </div></main>;
}
