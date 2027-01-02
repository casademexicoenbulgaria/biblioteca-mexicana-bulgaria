import Image from "next/image";
import Link from "next/link";
import { institution } from "@/config/institution";
import DonateLink from "@/components/donations/DonateLink";
import LiteraryVoices from "@/components/editorial/LiteraryVoices";
import Reveal from "@/components/motion/Reveal";
import FeaturedBookCarousel from "./FeaturedBookCarousel";
import styles from "./LibraryLanding.module.css";

export default function LibraryLanding() {
  return (
    <main className={styles.edition}>
      <section className={styles.hero}>
        <div className={styles.masthead}>
          <span>Una iniciativa cultural mexicana</span>
          <span>México · Bulgaria — 2026</span>
        </div>

        <div className={styles.identity}>
          <span>Biblioteca Mexicana</span>
          <small>en Bulgaria</small>
        </div>

        <figure className={styles.artwork}>
            <Image
              src="/editorial/velasco-valle-de-mexico-1891.jpg"
              alt="El Valle de México, paisaje de José María Velasco"
              width={846}
              height={287}
              priority
              sizes="100vw"
            />
            <figcaption>
              <span>
                José María Velasco · El Valle de México, 1891
              </span>
              <a
                href="https://commons.wikimedia.org/wiki/File:Jos%C3%A9_Mar%C3%ADa_Velasco_-_Valley_of_Mexico.jpg"
                target="_blank"
                rel="noopener noreferrer"
              >
                Fuente y derechos
              </a>
            </figcaption>
        </figure>

        <div className={styles.spread}>
          <div className={styles.intro}>
            <h1 className={styles.headline}>
              Hay muchas maneras
              de llevar a México
              <em> en el corazón.</em>
            </h1>

            <p className={styles.answer}>
              {institution.campaign.closing}
            </p>

            <p className={styles.description}>
              Estamos construyendo un hogar permanente
              para la literatura mexicana en Bulgaria.
              También puede ser parte de tu historia.
            </p>

            <DonateLink>
              Forma parte de esta historia
            </DonateLink>

            <p className={styles.note}>
              Desde cualquier parte del mundo.
              Tú eliges la cantidad.
            </p>
          </div>

          <FeaturedBookCarousel />
        </div>



        <div className={styles.editionFoot}>
          <a href="#biblioteca">
            Descubre el proyecto ↓
          </a>
          <span>Literatura · Patrimonio · Identidad</span>
        </div>
      </section>


      <div className={styles.voices}>
        <LiteraryVoices />
      </div>

      <section id="biblioteca" className={styles.project}>
        <Reveal className={styles.projectGrid}>
          <div>
            <p className={styles.kicker}>
              01 / El proyecto
            </p>
            <h2 className={styles.heading}>
              Un monumento vivo de la
              <em> literatura mexicana.</em>
            </h2>
          </div>

          <div className={styles.prose}>
            <p className={styles.dropcap}>
              La Fundación Casa de México en Bulgaria
              impulsa la creación de una biblioteca
              física con la vocación de convertirse
              en la biblioteca mexicana más grande
              de su región.
            </p>
            <p>
              Una obra colectiva destinada a preservar,
              difundir y honrar las letras de México
              en Europa, abierta a todos aquellos que
              deseen contribuir a construirla.
            </p>
          </div>
        </Reveal>

        <div className={styles.numbers}>
          <div>
            <strong>
              {institution.collection.receivedBooksMinimum}+
            </strong>
            <span>Libros recibidos en donación</span>
          </div>

          <div>
            <strong>
              {institution.collection.initialTarget.toLocaleString("en-US")}
            </strong>
            <span>Obras como objetivo inicial</span>
          </div>

          <div className={styles.numberMessage}>
            <em>Una historia que ya comenzó.</em>
            <DonateLink secondary>
              Ayúdanos a continuarla
            </DonateLink>
          </div>
        </div>
      </section>

      <section className={styles.patron} aria-labelledby="madrina-heading">
        <div>
          <p className={styles.kicker}>Nuestra madrina</p>
          <h2 id="madrina-heading">Sophie Bejarano <em>de Goldberg</em></h2>
        </div>
        <div className={styles.prose}>
          <p>Escritora mexicana de raíces búlgaras, hija de un hombre nacido en Varna. Su trayectoria literaria y su memoria familiar encarnan la vocación de esta Biblioteca: acercar a México y Bulgaria a través de sus letras.</p>
          <Link href="/madrina" className={styles.catalogLink}>Conocer su historia <span aria-hidden="true">→</span></Link>
        </div>
      </section>

      <section className={styles.manifesto}>
        <Reveal className={styles.manifestoInner}>
          <p className={styles.kicker}>
            02 / Una obra colectiva
          </p>
          <h2>
            A quienes escriben.<br />
            A quienes publican.<br />
            <em>A quienes aman leer.</em>
          </h2>
          <p>
            Autores, editoriales, empresas, instituciones
            educativas y lectores: todos pueden formar
            parte de este patrimonio cultural mexicano.
          </p>
          <DonateLink>Quiero contribuir</DonateLink>
        </Reveal>
      </section>

      <section id="catalogo" className={styles.future}>
        <Reveal className={styles.projectGrid}>
          <div className={styles.letterpress}
               aria-hidden="true">
            <span>Las</span>
            <strong>Letras.</strong>
            <small>MÉXICO / BULGARIA</small>
          </div>

          <div>
            <p className={styles.kicker}>
              03 / Catálogo bibliográfico
            </p>
            <h2 className={styles.heading}>
              El universo de las
              <em> letras mexicanas.</em>
            </h2>
            <div className={styles.prose}>
              <p>
                Un espacio dedicado a descubrir nuestros
                escritores, sus obras y su legado.
              </p>
              <p>
                Descubre nuestra selección de libros candidatos
                a incorporarse al acervo permanente
                de la Biblioteca Mexicana en Bulgaria.
              </p>
            </div>
            <Link href="/catalogo" className={styles.catalogLink}>
              Explorar el catálogo →
            </Link>
            <div><Link href="/revistas" className={styles.catalogLink}>Leer la revista Huellas →</Link></div>
            <div><a href="/huellas/difusion/es/index.html?utm_source=biblioteca" className={styles.catalogLink}>Descubrir las historias de HUELLAS →</a></div>
            <div className={styles.prose} style={{marginTop:18}}>
              <p>En HUELLAS: <a href="/huellas/difusion/es/amado-nervo.html?utm_source=biblioteca">Amado Nervo, una vida en palabras</a> · <a href="/huellas/difusion/es/jose-guadalupe-posada.html?utm_source=biblioteca">José Guadalupe Posada</a>.</p>
              <p><a href="https://artgallerycmb.org/obras.html">Explorar también la Galería de Arte Mexicano</a></p>
            </div>
          </div>
        </Reveal>
      </section>

      <section className={styles.closing}>
        <Image
          src="/branding/fundacion-oficial.jpeg"
          alt={institution.foundation}
          width={220}
          height={220}
        />
        <p className={styles.kicker}>
          Una iniciativa de la
        </p>
        <h2>{institution.foundation}</h2>
        <p>Un legado de México para las generaciones futuras.</p>
      </section>
    </main>
  );
}
