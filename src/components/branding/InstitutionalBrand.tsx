import Image from "next/image";
import Link from "next/link";
import { institution } from "@/config/institution";

export default function InstitutionalBrand() {
  return (
    <Link href="/" className="bmb-brand">
      <Image
        src="/branding/fundacion-oficial.jpeg"
        alt={institution.foundation}
        width={112}
        height={112}
        priority
        className="bmb-brand-logo"
      />
      <span className="bmb-brand-title">
        Biblioteca Mexicana
        <small>en Bulgaria</small>
      </span>
    </Link>
  );
}
