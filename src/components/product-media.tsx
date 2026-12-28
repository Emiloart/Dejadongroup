import Image from "next/image";
import { Package } from "lucide-react";

type ProductMediaProps = {
  name: string;
  src: string | null;
  alt?: string;
  priority?: boolean;
  sizes?: string;
};

export function ProductMedia({ name, src, alt, priority = false, sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" }: ProductMediaProps) {
  return (
    <div className="relative flex items-center justify-center overflow-hidden rounded-card bg-agriculture/[0.08]" style={src ? { aspectRatio: "4 / 3" } : undefined}>
      {src ? (
        <Image src={src} alt={alt || name} fill sizes={sizes} priority={priority} unoptimized={src.startsWith("/api/media/")} className="object-cover transition-transform duration-300 group-hover:scale-[1.025]" />
      ) : (
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-2 px-3 py-4 text-center text-agriculture">
          <Package aria-hidden="true" className="h-6 w-6" strokeWidth={1.25} />
          <span className="text-xs font-medium">Product photo unavailable</span>
        </div>
      )}
    </div>
  );
}
