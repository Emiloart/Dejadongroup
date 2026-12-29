import { ResponsiveHeroImage } from "@/components/responsive-hero-image";
import type { HeroImageAsset } from "@/lib/hero-media";
import type { ImageProps } from "next/image";

type HeroBackgroundProps = {
  image: HeroImageAsset;
  priority?: boolean;
  onLoad?: ImageProps["onLoad"];
  onError?: ImageProps["onError"];
  loading?: ImageProps["loading"];
  fetchPriority?: ImageProps["fetchPriority"];
  sizes?: string;
};

// Portrait screens still need a landscape source tall enough to cover the hero.
export function HeroBackground({ image, priority = false, sizes = "(max-width: 1023px) 1024px, 100vw", ...imageProps }: HeroBackgroundProps) {
  return (
    <div aria-hidden="true" className="hero-art pointer-events-none absolute inset-0 -z-10">
      <ResponsiveHeroImage asset={image} priority={priority} sizes={sizes} className="object-cover" {...imageProps} />
    </div>
  );
}
