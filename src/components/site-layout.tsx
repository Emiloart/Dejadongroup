import { Suspense, type ReactNode } from "react";
import localFont from "next/font/local";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const editorial = localFont({
  src: "../../node_modules/@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2",
  weight: "200 800",
  variable: "--font-editorial",
  adjustFontFallback: "Times New Roman"
});
const body = localFont({
  src: "../../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  weight: "100 1000",
  variable: "--font-body"
});

type SiteLayoutProps = {
  children: ReactNode;
};

export function SiteLayout({ children }: SiteLayoutProps) {
  return (
    <Suspense fallback={<div role="status" className="min-h-screen bg-warm">
      <span className="sr-only">Loading page…</span>
      <div className="h-20 bg-white" />
      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-14 motion-safe:animate-pulse">
        <div className="h-12 w-2/3 rounded-lg bg-forest/10" />
        <div className="h-6 w-1/2 rounded-lg bg-forest/10" />
        <div className="h-[40svh] rounded-2xl bg-forest/5" />
      </div>
    </div>}>
      <div className={`public-site min-h-screen bg-warm text-ink ${editorial.variable} ${body.variable}`}>
        <a href="#main-content" className="skip-link sr-only focus:not-sr-only">Skip to content</a>
        <SiteHeader />
        <main id="main-content" tabIndex={-1}>{children}</main>
        <SiteFooter />
      </div>
    </Suspense>
  );
}
