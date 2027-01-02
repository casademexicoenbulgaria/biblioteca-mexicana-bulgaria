import Link from "next/link";
export const metadata = { title: "Sophie Bejarano de Goldberg — Madrina de la Biblioteca", description: "La escritora mexicana de raíces búlgaras que une las letras de México con la memoria de Bulgaria." };
export default function MadrinaPage() {
  return <main className="cmb-profile">
    <p className="eyebrow"><Link href="/">Biblioteca Mexicana en Bulgaria</Link> / Nuestra madrina</p>
    <h1>Sophie Bejarano <em>de Goldberg</em></h1>
    <p className="lede">Una vida entre dos herencias. Una misma vocación: tender puentes entre México y Bulgaria a través de la literatura.</p>
    <div className="profile-body">
      <h2>Una historia profundamente compartida</h2>
      <p>Escritora mexicana nacida en la Ciudad de México, Sophie Bejarano de Goldberg pertenece a una familia de raíces sefardíes búlgaras y turcas. Su padre, Alberto Bejarano, nació en Varna. La memoria de aquella familia, su vida en Bulgaria durante la Segunda Guerra Mundial y su posterior llegada a México inspiran su novela <em>El jardín del mar</em>.</p>
      <p>Estudió comunicación en la Universidad Anáhuac y continuó su formación periodística en la Universidad de Texas en Austin. Su producción literaria abarca poesía, memoria histórica y narrativa. Entre sus títulos se encuentran <em>Vida y Pasiones</em>, <em>Sefarad de ayer, oy i manyana</em>, <em>Lunas de Estambul</em> y <em>El jardín del mar</em>.</p>
      <h2>De Varna a México, y de México a Bulgaria</h2>
      <p>En mayo de 2025, la traducción búlgara de <em>El jardín del mar</em>, realizada por Rada Gánkova, fue presentada en Sofía, Shumen y Varna. Su obra recupera la memoria de su familia y pone en diálogo dos países que han formado parte de su identidad.</p>
      <h2>La madrina de nuestra Biblioteca</h2>
      <p>Su padrinazgo tiene un significado singular para la Fundación Casa de México en Bulgaria. Pocas trayectorias expresan de manera tan natural aquello que la Biblioteca busca construir: un hogar para las letras mexicanas en Bulgaria. En Sophie, el vínculo no es solamente literario; es también familiar, histórico y profundamente humano.</p>
      <p><Link href="/catalogo">Descubrir el catálogo de la Biblioteca →</Link></p>
    </div>
    <section className="profile-sources"><h2>Fuentes</h2>
      <ul><li><a href="https://cultura.cervantes.es/sofia/es/el-jard%C3%ADn-del-mar/175325" target="_blank" rel="noopener noreferrer">Instituto Cervantes de Sofía — presentación de El jardín del mar</a></li><li><a href="https://www.penguinlibros.com/mx/171037-sofia-bejarano-eliakim" target="_blank" rel="noopener noreferrer">Penguin Libros — perfil de la autora</a></li><li><a href="https://www.nationallibrary.bg/BNB/s01/s01_2026_kn03.html" target="_blank" rel="noopener noreferrer">Biblioteca Nacional de Bulgaria — edición búlgara, 2025</a></li><li><a href="https://mc.government.bg/%D0%BD%D0%BE%D0%B2%D0%B8%D0%BD%D0%B8/%D0%BF%D1%80%D0%B5%D0%B4%D1%81%D1%82%D0%B0%D0%B2%D1%8F%D0%BD%D0%B5-%D0%BD%D0%B0-%D0%BA%D0%BD%D0%B8%D0%B3%D0%B0%D1%82%D0%B0-%D0%BC%D0%BE%D1%80%D1%81%D0%BA%D0%B0%D1%82%D0%B0-%D0%B3%D1%80%D0%B0%D0%B4/" target="_blank" rel="noopener noreferrer">Ministerio de Cultura de Bulgaria — historia familiar y presentación</a></li></ul>
    </section>
  </main>;
}
