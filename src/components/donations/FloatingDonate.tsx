"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { features } from "@/config/features";
import styles from "./FloatingDonate.module.css";

export default function FloatingDonate() {
  const pathname = usePathname();

  if (
    !features.freeDonationLink ||
    pathname === "/donar"
  ) {
    return null;
  }

  return (
    <Link
      href="/donar"
      className={styles.button}
      aria-label="Donar a la Biblioteca — Donate — Дарете"
    >
      <span className={styles.label}>
        Donar a la Biblioteca
        <small>Donate · Дарете</small>
      </span>
      <span aria-hidden="true">↗</span>
    </Link>
  );
}
