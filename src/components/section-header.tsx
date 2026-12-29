import type { ReactNode } from "react";
import type { Accent } from "@/types/site";

type SectionHeaderProps = {
  title: string;
  eyebrow?: string;
  children?: ReactNode;
  accent?: Accent;
  as?: "h1" | "h2";
  inverse?: boolean;
};

export function SectionHeader({ title, eyebrow, children, accent = "orange", as: Heading = "h2", inverse = false }: SectionHeaderProps) {
  return (
    <div className="max-w-3xl">
      {eyebrow ? (
        <p className={`mb-3 text-xs font-bold uppercase tracking-[0.14em] ${inverse ? "hero-eyebrow text-white" : accent === "green" ? "text-agriculture" : "text-orangeAction"}`}>
          {eyebrow}
        </p>
      ) : null}
      <Heading className={inverse ? "hero-title text-white" : "section-heading text-forest"}>{title}</Heading>
      {children ? <div className={`mt-4 max-w-xl ${inverse ? "text-white" : "text-stone-600"}`}>{children}</div> : null}
    </div>
  );
}
