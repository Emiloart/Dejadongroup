import Link from "next/link";
import type { BusinessSection } from "@/types/site";

type SectionGridProps = {
  sections: BusinessSection[];
  accent?: "orange" | "green";
};

export function SectionGrid({ sections, accent = "orange" }: SectionGridProps) {
  const linkTone = accent === "green" ? "hover:text-agriculture" : "hover:text-orangeAction";

  return (
    <div className="grid gap-x-10 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {sections.map((section) => (
        <Link
          key={section.href}
          href={section.href}
          className={`py-3 text-base font-semibold text-forest hover:underline transition-colors ${linkTone}`}
        >
          {section.name}
          {section.sections?.length ? (
            <span className="mt-3 block text-sm font-normal leading-6 text-stone-500">
              {section.sections.map((child) => child.name).join(" · ")}
            </span>
          ) : null}
        </Link>
      ))}
    </div>
  );
}
