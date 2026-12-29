import type { ReactNode } from "react";

type PageSectionProps = {
  children: ReactNode;
  tinted?: boolean;
  className?: string;
};

export function PageSection({ children, tinted = false, className = "" }: PageSectionProps) {
  return (
    <section className={tinted ? "bg-white" : "bg-warm"}>
      <div className={`page-section mx-auto max-w-7xl px-5 sm:px-6 lg:px-8 ${className}`}>{children}</div>
    </section>
  );
}
