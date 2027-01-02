import Link from "next/link";
import { literaryVoices } from "@/data/editorial/literary-voices";
export const metadata = { title: "Voces de México — Escritores mexicanos", description: "Un recorrido por la tradición literaria mexicana y sus voces, con perfiles documentados." };
const profiles = [
  {name:"Sor Juana Inés de la Cruz",id:"sor-juana",years:"1648–1695",bio:"Figura central de la literatura novohispana, cultivó poesía, teatro y prosa. Su pensamiento exploró el conocimiento, la condición de las mujeres y la cultura de su época. Entre sus obras se encuentran Primero sueño, Los empeños de una casa y Respuesta a sor Filotea de la Cruz.",source:"https://www.elem.mx/autor/datos/1161"},
  {name:"Juan Rulfo",id:"juan-rulfo",years:"1917–1986",bio:"Narrador y fotógrafo jalisciense. Su literatura transforma la experiencia del México rural, la violencia y la memoria en una voz narrativa singular. El llano en llamas (1953) y Pedro Páramo (1955) son obras fundamentales de su legado.",source:"https://www.elem.mx/autor/datos/970"},
  {name:"Rosario Castellanos",id:"rosario-castellanos",years:"1925–1974",bio:"Poeta, novelista, ensayista y diplomática mexicana. Su obra examina las relaciones sociales, las desigualdades y la condición de las mujeres, especialmente en el contexto de Chiapas. Destacan Balún Canán, Oficio de tinieblas y Poesía no eres tú.",source:"https://www.elem.mx/autor/datos/211"},
  {name:"Amado Nervo",id:"amado-nervo",years:"1870–1919",bio:"Poeta, narrador, periodista y diplomático nacido en Tepic. Su obra se inscribe en el modernismo hispanoamericano y aborda, entre otros temas, la espiritualidad, el amor y la muerte. Publicó Místicas, Serenidad y Elevación.",source:"https://www.elem.mx/autor/datos/764"}
];
export default function AuthorsPage(){
 return <main className="cmb-profile">
  <p className="eyebrow"><Link href="/">Biblioteca Mexicana en Bulgaria</Link> / Escritores</p>
  <h1>Voces <em>de México</em></h1>
  <p className="lede">Una tradición literaria sin fronteras. Descubre las vidas, las obras y el legado de quienes han dado voz a México.</p>
  <section aria-label="Perfiles documentados" className="cmb-author-list">{profiles.map(p=><article key={p.id} id={p.id}><p className="eyebrow">{p.years}</p><h2>{p.name}</h2><p>{p.bio}</p><a href={p.source} target="_blank" rel="noopener noreferrer">Fuente: Enciclopedia de la Literatura en México →</a></article>)}</section>
  <section><h2>Índice de voces</h2><p>El repertorio de autores se enriquecerá progresivamente con nuevos perfiles documentados.</p><ul className="cmb-author-index">{literaryVoices.map(n=>{const p=profiles.find(x=>x.name===n);return <li key={n}>{p?<a href={"#"+p.id}>{n}</a>:n}</li>})}</ul></section>
  <p><Link href="/catalogo">Consultar el catálogo de libros →</Link></p>
 </main>
}
