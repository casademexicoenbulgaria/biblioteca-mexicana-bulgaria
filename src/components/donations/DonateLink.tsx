import Link from "next/link";
import { features } from "@/config/features";

export default function DonateLink({
  children = "Donar ahora",
  secondary = false,
}: {
  children?: React.ReactNode;
  secondary?: boolean;
}) {
  if (!features.freeDonationLink) return null;

  return (
    <Link
      href="/donar"
      className={
        secondary
          ? "bmb-donate bmb-donate-secondary"
          : "bmb-donate"
      }
    >
      {children}
      <span aria-hidden="true">↗</span>
    </Link>
  );
}
