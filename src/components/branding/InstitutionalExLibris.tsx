import Image from "next/image";
import { institution } from "@/config/institution";

export default function InstitutionalExLibris({
  compact = false,
}: {
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact
          ? "bmb-exlibris bmb-exlibris-compact"
          : "bmb-exlibris"
      }
    >
      <div className="bmb-exlibris-mark">
        <Image
          src="/branding/fundacion-oficial.jpeg"
          alt={institution.foundation}
          width={300}
          height={300}
          className="bmb-exlibris-logo"
        />
      </div>
    </div>
  );
}
