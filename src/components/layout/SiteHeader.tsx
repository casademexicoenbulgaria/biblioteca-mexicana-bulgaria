import Link from "next/link";
import InstitutionalBrand from
  "@/components/branding/InstitutionalBrand";
import DonateLink from
  "@/components/donations/DonateLink";

export default function SiteHeader() {
  return (
    <header className="bmb-header">
      <div className="bmb-shell bmb-header-inner">
        <InstitutionalBrand />

        <nav className="bmb-navigation"
             aria-label="Navegación principal">
          <Link href="/#biblioteca">El proyecto</Link>
          <Link href="/autores">Escritores</Link>
          <Link href="/catalogo">Catálogo</Link>
          <Link href="/madrina">Madrina</Link>
          <Link href="/revistas">Revistas</Link>
          <Link href="/contacto">Contacto</Link>
        </nav>

        <DonateLink />
      </div>
    </header>
  );
}
