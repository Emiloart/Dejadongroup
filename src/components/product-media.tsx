import Image from "next/image";
import { Package } from "lucide-react";

type ProductMediaProps = {
  name: string;
  src: string | null;
  alt?: string;
  priority?: boolean;
  sizes?: string;
  wide?: boolean;
};

export function ProductMedia({ name, src, alt, priority = false, sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw", wide = false }: ProductMediaProps) {
  // Two brochure photos include a fragment of the preceding line at the top.
  const framing = src === "/images/marketplace/cow-2027.webp" || src === "/images/marketplace/achalugo-2027.webp"
    ? "origin-bottom scale-[1.035] object-contain"
    : `${wide ? "bg-white object-contain" : "object-cover"} group-hover:scale-[1.025]`;
  return (
    <div className="relative flex items-center justify-center overflow-hidden rounded-card bg-agriculture/[0.08]" style={src ? { aspectRatio: wide ? "16 / 9" : "4 / 3" } : undefined}>
      {src ? (
        <Image src={src} alt={alt || name} fill sizes={sizes} priority={priority} unoptimized={src.startsWith("/api/media/")} className={`${framing} transition-transform duration-300`} />
      ) : (
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-2 px-3 py-4 text-center text-agriculture">
          <Package aria-hidden="true" className="h-6 w-6" strokeWidth={1.25} />
          <span className="text-xs font-medium">Product photo unavailable</span>
        </div>
      )}
    </div>
  );
}
