import Image from "next/image";
import { COMPANY_NAME } from "@/lib/business-rules";

/** Company logo (public/logo.png, 1200 × 228, transparent background). */
export function CompanyLogo({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/logo.png"
      alt={COMPANY_NAME}
      width={1200}
      height={228}
      priority={priority}
      className={`h-auto ${className ?? ""}`}
    />
  );
}
