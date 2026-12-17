import type { Metadata } from "next";
import { findPreferredBook } from "@/lib/payments/preferred-book";
import Link from "next/link";
import { isPaymentEnabled } from "@/lib/payments/environment";
import DonationCheckout from
  "@/components/donations/DonationCheckout";

export const metadata: Metadata = {
  title: "Biblioteca Mexicana en Bulgaria — Donaciones",
  robots: { index: false, follow: false },
};

export default async function DonationPage({ searchParams }: { searchParams: Promise<{ isbn?: string | string[] }> }) {
  if (!isPaymentEnabled()) {
    return (
      <main className="bmb-section bmb-shell">
        <h1>Donaciones / Donations / Дарения</h1>
        <p>Próximamente / Coming soon / Очаквайте скоро</p>
      </main>
    );
  }

  const { isbn } = await searchParams;
  const preferredBook = typeof isbn === "string" ? await findPreferredBook(isbn) : null;
  if (isbn !== undefined && !preferredBook) {
    return <main className="bmb-section bmb-shell">
      <h1>Edición no disponible</h1>
      <p>No pudimos confirmar la edición seleccionada. No se realizará ningún cobro.</p>
      <Link href="/catalogo">Volver al catálogo</Link>
    </main>;
  }
  return <DonationCheckout preferredBook={preferredBook} />;
}
