import Image from "next/image";
import logo from "@/assets/DE JADON LOGO (Green) (1).svg";

type BrandLogoProps = {
  className?: string;
  light?: boolean;
  priority?: boolean;
};

export function BrandLogo({ className = "", light = false, priority = false }: BrandLogoProps) {
  return (
    <Image
      src={logo}
      alt="De Jadon Group"
      width={160}
      height={54}
      priority={priority}
      unoptimized
      className={`${light ? "brightness-0 invert" : ""} ${className}`}
    />
  );
}
