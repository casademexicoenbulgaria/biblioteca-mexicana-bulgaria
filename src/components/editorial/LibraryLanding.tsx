import InstitutionalExLibris from "@/components/branding/InstitutionalExLibris";
import { institution } from "@/config/institution";
import DonateLink from
  "@/components/donations/DonateLink";
import LiteraryVoices from
  "@/components/editorial/LiteraryVoices";
import Reveal from "@/components/motion/Reveal";

export default function LibraryLanding() {
  return (
    <main>
      <section className="bmb-hero">
        <div className="bmb-shell">
          <div className="bmb-hero-edition">
            <span>De México para el mundo</span>
            <span>Est. 2026 · Bulgaria</span>
          </div>

          <div className="bmb-hero-grid">
            <div className="bmb-hero-copy">
              <h1 className="bmb-hero-title">
                <span className="bmb-enter bmb-enter-1">
                  Hay muchas maneras
                </span>
                <span className="bmb-enter bmb-enter-2">
                  de llevar a México
                </span>
                <em className="bmb-enter bmb-enter-3">
                  en el corazón.
                </em>
              </h1>

              <p className="bmb-hero-answer
                            bmb-enter bmb-enter-4">
                {institution.campaign.closing}
              </p>

              <p className="bmb-hero-description">
                Contribuye a crear en Bulgaria
                un hogar permanente para la
                literatura mexicana.
              </p>

              <DonateLink>
                Forma parte de esta historia
              </DonateLink>

              <p className="bmb-payment-note">
                Desde cualquier parte del mundo.
                Tú eliges la cantidad.
              </p>
            </div>


            <aside className="bmb-literary-frontispiece">
              <div className="bmb-frontispiece-top">
                <span>MÉXICO</span>
                <span>БЪЛГАРИЯ</span>
              </div>

              <InstitutionalExLibris />

              <div className="bmb-frontispiece-rule" />

              <p className="bmb-frontispiece-title">
                Biblioteca<br />
                <em>Mexicana</em>
                <small>en Bulgaria</small>
              </p>

              <p className="bmb-frontispiece-subtitle">
                {institution.subtitle}
              </p>

              <div className="bmb-frontispiece-bottom">
                <span>Literatura sin fronteras</span>
                <span>2026</span>
              </div>
            </aside>
          </div>

          <div className="bmb-hero-foot">
            <a href="#biblioteca">
              Descubre el proyecto
              <span aria-hidden="true"> ↓</span>
            </a>
            <span>Literatura · Patrimonio · México</span>
          </div>
        </div>
      </section>

      <LiteraryVoices />

      <section id="biblioteca"
               className="bmb-section">
        <div className="bmb-shell">
          <Reveal className="bmb-about-grid">
            <div>
              <p className="bmb-overline">
                La biblioteca
              </p>
              <h2 className="bmb-heading">
                Un monumento vivo de
                la literatura mexicana.
              </h2>
            </div>

            <div className="bmb-prose">
              <p>
                La Fundación Casa de México
                en Bulgaria impulsa la creación
                de una biblioteca física con la
                vocación de convertirse en la
                biblioteca mexicana más grande
                de su región.
              </p>

              <p>
                Un espacio permanente para
                preservar, difundir y honrar
                las letras de México en Europa.
                Una obra colectiva, abierta a
                quienes deseen contribuir a
                construirla.
              </p>
            </div>
          </Reveal>

          <Reveal className="bmb-statistics">
            <div className="bmb-stat">
              <strong>300<span>+</span></strong>
              <p>Libros recibidos en donación</p>
            </div>
            <div className="bmb-stat">
              <strong>1,500</strong>
              <p>Obras como objetivo inicial</p>
            </div>
            <div className="bmb-stat-message">
              <p>
                Una historia que ya comenzó.
              </p>
              <DonateLink secondary>
                Ayúdanos a continuarla
              </DonateLink>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="bmb-contribute">
        <div className="bmb-shell">
          <Reveal className="bmb-contribute-grid">
            <div>
              <p className="bmb-overline">
                Tu participación
              </p>
              <h2 className="bmb-heading">
                También puedes formar parte
                de esta historia.
              </h2>
            </div>

            <div>
              <p className="bmb-contribute-copy">
                Desde hoy puedes contribuir
                económicamente a la consolidación
                de la Biblioteca Mexicana en Bulgaria,
                independientemente del país en que
                te encuentres.
              </p>

              <DonateLink>Realizar una aportación</DonateLink>

              <p className="bmb-payment-note">
                Aportación voluntaria mediante Stripe.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      <section id="catalogo"
               className="bmb-section">
        <div className="bmb-shell">
          <Reveal className="bmb-catalogue-grid">
            <div className="bmb-catalogue-number"
                 aria-hidden="true">
              Aa.
            </div>

            <div>
              <p className="bmb-overline">
                Próximamente
              </p>
              <h2 className="bmb-heading">
                Descubrir México
                a través de sus letras.
              </h2>
              <div className="bmb-prose">
                <p>
                  Nuestro catálogo bibliográfico
                  permitirá descubrir la literatura
                  mexicana, seleccionar obras y
                  contribuir directamente a su
                  incorporación a la biblioteca.
                </p>
                <p>
                  También construiremos un espacio
                  dedicado al conocimiento de nuestros
                  autores, sus obras y su legado.
                </p>
              </div>
              <DonateLink secondary>
                Contribuir desde ahora
              </DonateLink>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="bmb-invitation">
        <div className="bmb-shell">
          <Reveal>
            <p className="bmb-overline">
              Una obra colectiva
            </p>
            <h2>
              A quienes escriben.<br />
              A quienes publican.<br />
              <em>A quienes aman leer.</em>
            </h2>
            <p>
              Autores, editoriales, empresas,
              instituciones educativas y lectores:
              todos pueden formar parte de este
              patrimonio cultural mexicano.
            </p>
            <DonateLink>
              Quiero contribuir
            </DonateLink>
          </Reveal>
        </div>
      </section>
    </main>
  );
}
