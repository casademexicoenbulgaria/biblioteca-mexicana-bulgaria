import InstitutionalPartners from "@/components/layout/InstitutionalPartners";
import Link from "next/link";
import { institution } from "@/config/institution";
import DonateLink from
  "@/components/donations/DonateLink";

export default function SiteFooter() {
  return (
    <footer className="bmb-footer">
      <div className="bmb-shell">
        <div className="bmb-footer-grid">
          <div>
            <p className="bmb-overline">
              Una iniciativa de la
            </p>
            <h2>{institution.foundation}</h2>
            <p>Sofía, Bulgaria.</p>
          </div>
          <div>
            <p className="bmb-footer-invitation">
              Las letras de México
              no conocen fronteras.
            </p>
            <DonateLink>Contribuir al legado</DonateLink>
          </div>
        </div>

        <InstitutionalPartners platform="biblioteca" dark />
        <div className="bmb-footer-bottom">
          © 2026 {institution.foundation}
        </div>
      </div>
      <div style={{
          textAlign: "center",
          padding: "20px 16px"
        }}>
          <Link href="/contacto">
            Contacto · Contact · Контакти
          </Link>
        </div>
      </footer>
  );
}
