import { ResponsiveHeroImage } from "@/components/responsive-hero-image";
import Link from "next/link";
import { heroMedia } from "@/lib/hero-media";
import type { Business } from "@/types/site";

type BusinessCardProps = {
  business: Business;
  showSections?: boolean;
  featured?: boolean;
};

const businessPreviews = {
  agriculture: {
    image: heroMedia.agriculture,
    description: "Food production through crop farming, poultry, fishery and sustainable farming."
  },
  "agro-real-estate": {
    image: heroMedia.agroRealEstate,
    description: "Own productive farmland through cultivated land sales and managed farming opportunities."
  },
  flexisave: {
    image: heroMedia.flexisave,
    description: "Structured savings to support disciplined financial planning and work towards your goals."
  }
};

export function BusinessCard({ business, showSections = false, featured = false }: BusinessCardProps) {
  const linkTone = business.accent === "green" ? "hover:text-agriculture" : "hover:text-orangeAction";
  const preview = businessPreviews[business.slug];

  return (
    <article className="business-card flex h-full min-w-0 flex-col overflow-hidden rounded-2xl bg-white">
      <Link href={business.href} className={`group flex flex-1 flex-col focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orangeAction ${featured ? "sm:flex-row" : ""} ${linkTone}`}>
        <div className={`photo-frame relative aspect-[4/3] overflow-hidden bg-forest/10 ${featured ? "sm:w-1/2 sm:aspect-[16/9]" : ""}`}>
          <ResponsiveHeroImage asset={preview.image} sizes={featured ? "(min-width: 1280px) 608px, (min-width: 640px) 48vw, 94vw" : "(min-width: 1280px) 394px, (min-width: 1024px) 32vw, (min-width: 640px) 48vw, 94vw"} className="object-cover" />
        </div>
        <div className={`flex flex-1 flex-col p-5 ${featured ? "justify-center lg:p-10" : "lg:p-6"}`}>
          <h3 className={`text-2xl font-medium text-forest ${featured ? "lg:text-3xl" : ""}`}>{business.name}</h3>
          <p className={`mt-2 text-sm leading-6 text-stone-600 ${featured ? "lg:text-base lg:leading-7" : ""}`}>{preview.description}</p>
          <span className={`block pt-5 text-sm font-semibold ${featured ? "" : "mt-auto"} ${business.accent === "green" ? "text-agriculture" : "text-orangeAction"}`}>
            Explore business
          </span>
        </div>
      </Link>
      {showSections ? (
        <ul className={`grid gap-x-4 bg-forest/5 px-5 py-3 sm:grid-cols-2 ${featured ? "lg:grid-cols-3" : ""}`}>
          {business.sections.map((section) => (
            <li key={section.href}>
              <Link href={section.href} className={`inline-flex min-h-11 items-center py-2 text-sm leading-6 text-stone-600 underline-offset-4 transition-colors hover:underline ${linkTone}`}>
                {section.name}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
