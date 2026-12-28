import type { ReactNode } from "react";
import type { HeroImageAsset } from "@/lib/hero-media";
import { HeroBackground } from "@/components/hero-background";
import { ImageCanvas } from "@/components/image-canvas";
import { SectionHeader } from "@/components/section-header";
import type { Accent } from "@/types/site";

type PageHeroProps = {
  title: string;
  eyebrow?: string;
  canvasLabel?: string;
  image?: HeroImageAsset;
  accent?: Accent;
  children?: ReactNode;
  actions?: ReactNode;
};

export function PageHero({ title, eyebrow, canvasLabel, image, accent = "orange", children, actions }: PageHeroProps) {
  if (image) {
    return (
      <section className="hero-layout">
        <div className="hero-photo">
          <HeroBackground image={image} sizes="(min-width: 768px) 50vw, 100vw" priority />
        </div>
        <div className="hero-copy">
          <SectionHeader title={title} eyebrow={eyebrow} accent={accent} as="h1" inverse>
            {children}
          </SectionHeader>
          {actions ? <div className="mt-7 flex flex-wrap items-center gap-3">{actions}</div> : null}
        </div>
      </section>
    );
  }

  return (
    <div className={canvasLabel ? "grid gap-10 lg:grid-cols-[1fr_0.9fr] lg:items-center lg:gap-20" : "max-w-3xl"}>
      <div>
        <SectionHeader title={title} eyebrow={eyebrow} accent={accent} as="h1">
          {children}
        </SectionHeader>
        {actions ? <div className="mt-8 flex flex-wrap items-center gap-3 sm:gap-5">{actions}</div> : null}
      </div>
      {canvasLabel ? <ImageCanvas label={canvasLabel} accent={accent} /> : null}
    </div>
  );
}
