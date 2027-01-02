import { referencePrices } from "@/lib/reference-prices";
import Link from "next/link";
import Image from "next/image";
import styles from "./Sophie.module.css";

export const metadata = {
  title: "Sophie Bejarano de Goldberg — Madrina de la Biblioteca",
  description: "Escritora mexicana de raíces búlgaras. La trayectoria literaria y familiar de la madrina de la Biblioteca Mexicana en Bulgaria.",
};
const asset="/editorial/sophie/";
const books = [
  { title:"Lunas de Estambul", isbn:"9786070761249", image:"lunas-de-estambul.jpeg", width:182, height:276, blurb:"Ventura deja Turquía para comenzar una vida en México. Su historia recorre las tradiciones sefardíes, las pérdidas y la memoria de una tierra lejana." },
  { title:"El jardín del mar", isbn:"9786073188289", image:"el-jardin-del-mar.jpeg", width:181, height:278, blurb:"A través de un niño llamado Alberto, la novela recupera la experiencia de una familia judía en Bulgaria durante la Segunda Guerra Mundial." },
  { title:"La piel de las azucenas", isbn:"9786073943499", image:"la-piel-de-las-azucenas.jpeg", width:225, height:225, blurb:"En 1956, Rosario y su madre dejan Veracruz rumbo a la capital. Desde ese desarraigo se despliega una historia de tres generaciones de mujeres." }
];
export default function MadrinaPage(){
  return <main className={styles.page}>
    <article className={styles.shell}>
      <div className={styles.breadcrumb}><Link href="/">Biblioteca Mexicana</Link><span aria-hidden="true">/</span><span>Nuestra madrina</span></div>
      <header className={styles.hero}>
        <div className={styles.title}>
          <p className={styles.kicker}>Nuestra madrina</p>
          <h1>Sophie Bejarano <em>de Goldberg</em></h1>
          <p className={styles.deck}>Dos países, una memoria compartida.</p>
          <p className={styles.intro}>Mexicana de nacimiento y de raíces búlgaras, la escritora Sophie Bejarano de Goldberg encuentra en la literatura un lugar de encuentro entre las dos tierras que forman parte de su historia.</p>
          <a className={styles.textLink} href="#obra">Descubrir su obra <span aria-hidden="true">↓</span></a>
        </div>
        <figure className={styles.portrait}>
          <Image unoptimized src={asset+"sophie.webp"} width={396} height={449} alt="Retrato de Sophie Bejarano de Goldberg" priority />
          <figcaption>Sophie Bejarano de Goldberg, madrina de la Biblioteca Mexicana en Bulgaria.</figcaption>
        </figure>
      </header>
      <section className={styles.story} aria-labelledby="origen">
        <aside className={styles.marginNote}><span>Ciudad de México / Varna</span><p>Una historia familiar que une dos orillas.</p></aside>
        <div className={styles.prose}>
          <h2 id="origen">Las raíces de una escritora</h2>
          <p className={styles.dropcap}>Nacida en la Ciudad de México, Sophie pertenece a una familia de origen sefardí, con raíces en Bulgaria y Turquía. Su padre, Alberto Bejarano, nació en Varna. La experiencia de su familia durante la Segunda Guerra Mundial y su posterior llegada a México nutren la memoria que la autora ha convertido en literatura.</p>
          <p>Estudió Ciencias de la Comunicación y se formó en periodismo en la Universidad de Texas, en Austin. Ha colaborado en revistas y cultivado géneros diversos: la poesía, con <em>Vida y Pasiones</em>; la memoria histórica, con <em>Sefarad de ayer, oy i manyana</em>; y la narrativa, desde su primera novela, <em>Lunas de Estambul</em>.</p>
          <p>Al volver la mirada a las historias familiares, Sophie recupera lenguas, costumbres y experiencias de migración que se entrelazan con México. En su escritura, la memoria no es una frontera, sino un territorio de encuentro.</p>
        </div>
      </section>
      <section id="obra" className={styles.works} aria-labelledby="obra-title">
        <div className={styles.sectionHead}><h2 id="obra-title">Su obra literaria</h2><p>Ediciones en español</p></div>
        <div className={styles.bookGrid}>{books.map(book=><article key={book.isbn} className={styles.book}>
          <Link className={styles.coverLink} href={"/libro/"+book.isbn} aria-label={"Ver ficha de "+book.title}>
            <Image unoptimized src={asset+book.image} alt={"Portada de "+book.title} width={book.width} height={book.height} />
          </Link>
          <h3><Link href={"/libro/"+book.isbn}>{book.title}</Link></h3>
          <p>{book.blurb}</p>{referencePrices[book.isbn] && <p style={{fontSize:"0.95rem",lineHeight:1.5,margin:"0.75rem 0"}}>Precio de referencia: <strong>{referencePrices[book.isbn].label} MXN</strong> · <a href={referencePrices[book.isbn].url} target="_blank" rel="noopener noreferrer">Porrúa</a><small style={{display:"block",color:"#666"}}>Precio comunicado el 2 de enero de 2027; sujeto a cambios.</small></p>}
          <Link className={styles.textLink} href={"/libro/"+book.isbn}>Ficha del catálogo <span aria-hidden="true">↗</span></Link>
        </article>)}</div>
      </section>
      <section className={styles.bulgaria} aria-labelledby="bulgaria-title">
        <figure className={styles.translation}>
          <Image unoptimized src={asset+"morskata-gradina.webp"} alt="Portada de Морската градина, traducción búlgara de El jardín del mar" width={374} height={534}/>
          <figcaption>Морската градина · Traducción de Rada Gánkova, 2025.</figcaption>
        </figure>
        <div className={styles.prose}>
          <p className={styles.kicker}>Del español al búlgaro</p>
          <h2 id="bulgaria-title">El regreso a Varna</h2>
          <p className={styles.largeText}>Con <em>El jardín del mar</em>, la memoria familiar de Sophie regresó al país en que había nacido su padre.</p>
          <p>En mayo de 2025, la traducción búlgara de la novela, <em lang="bg">Морската градина</em>, realizada por Rada Gánkova, se presentó en Sofía, Shumen y Varna. Una historia escrita en español encontró así nuevos lectores en la lengua del país del que surgió.</p>
          <Link className={styles.textLink} href="/libro/9786073188289">Conocer la edición española <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
      <section className={styles.closing}>
        <p className={styles.kicker}>Fundación Casa de México en Bulgaria</p>
        <h2>Una madrina que encarna nuestra razón de ser.</h2>
        <p>En la trayectoria de Sophie convergen de manera singular las dos culturas que dan sentido a la Biblioteca. Su padrinazgo nace de una afinidad profunda: preservar la memoria, reconocer el valor de las letras y hacer de Bulgaria un hogar para la literatura mexicana.</p>
        <Link className={styles.textLink} href="/catalogo">Explorar el catálogo <span aria-hidden="true">↗</span></Link>
      </section>
      <details className={styles.sources}><summary>Referencias bibliográficas</summary><ul>
        <li><a href="https://cultura.cervantes.es/sofia/es/el-jard%C3%ADn-del-mar/175325" target="_blank" rel="noopener noreferrer">Instituto Cervantes de Sofía · El jardín del mar</a></li>
        <li><a href="https://www.planetadelibros.com/autor/sophie-goldberg/000044088" target="_blank" rel="noopener noreferrer">Planeta · Sophie Goldberg</a></li>
        <li><a href="https://www.caniem.org/catalogo-venta-derechos/product/el-jardin-del-mar/" target="_blank" rel="noopener noreferrer">CANIEM · El jardín del mar</a></li>
        <li><a href="https://www.elem.mx/obra/datos/207544" target="_blank" rel="noopener noreferrer">Enciclopedia de la Literatura en México · Lunas de Estambul</a></li>
        <li><a href="https://www.planetadelibros.com/libro-la-piel-de-las-azucenas/451227" target="_blank" rel="noopener noreferrer">Planeta · La piel de las azucenas</a></li>
        <li><a href="https://www.nationallibrary.bg/BNB/s01/s01_2026_kn03.html" target="_blank" rel="noopener noreferrer">Biblioteca Nacional de Bulgaria · Edición búlgara</a></li>
      </ul></details>
    </article>
  </main>;
}