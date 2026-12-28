import { Suspense, type ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

type SiteLayoutProps = {
  children: ReactNode;
};

export function SiteLayout({ children }: SiteLayoutProps) {
  return (
    <Suspense fallback={<p className="p-6" role="status">Loading page…</p>}>
      <div className="min-h-screen bg-warm text-ink">
        <a href="#main-content" className="skip-link sr-only focus:not-sr-only">Skip to content</a>
        <SiteHeader />
        <main id="main-content" tabIndex={-1}>{children}</main>
        <SiteFooter />
      </div>
    </Suspense>
  );
}
