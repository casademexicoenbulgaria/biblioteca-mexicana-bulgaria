import type { Metadata } from "next";
import { isPaymentEnabled } from "@/lib/payments/environment";
import DonationCheckout from
  "@/components/donations/DonationCheckout";

export const metadata: Metadata = {
  title: "Biblioteca Mexicana en Bulgaria — Donaciones",
  robots: { index: false, follow: false },
};

export default function DonationPage() {
  if (!isPaymentEnabled()) {
    return (
      <main className="bmb-section bmb-shell">
        <h1>Donaciones / Donations / Дарения</h1>
        <p>Próximamente / Coming soon / Очаквайте скоро</p>
      </main>
    );
  }

  return <DonationCheckout />;
}
