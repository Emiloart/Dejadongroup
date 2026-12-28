"use client";

import Link from "next/link";
import { ChevronDown, Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { businesses, mainNavigation } from "@/lib/site-data";

function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [businessesOpen, setBusinessesOpen] = useState(false);
  const [mobileBusinessesOpen, setMobileBusinessesOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const dropdownButtonRef = useRef<HTMLButtonElement>(null);
  const firstBusinessLinkRef = useRef<HTMLAnchorElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setBusinessesOpen(false);
    setMobileBusinessesOpen(false);
  }, [pathname]);

  useEffect(() => {
    function dismissOutside(event: Event) {
      if (!dropdownRef.current?.contains(event.target as Node)) setBusinessesOpen(false);
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (!headerRef.current?.contains(target) || (event.type === "focusin" && !target.closest("#mobile-navigation, [aria-controls=mobile-navigation]"))) {
        setMenuOpen(false);
      }
    }
    function resetMenus() {
      setBusinessesOpen(false);
      setMenuOpen(false);
    }
    const desktop = window.matchMedia("(min-width: 1024px)");
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (businessesOpen) {
        setBusinessesOpen(false);
        dropdownButtonRef.current?.focus();
      } else if (menuOpen) {
        setMenuOpen(false);
        mobileMenuButtonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    desktop.addEventListener("change", resetMenus);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      desktop.removeEventListener("change", resetMenus);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [businessesOpen, menuOpen]);

  return (
    <header ref={headerRef} className="site-header sticky top-0 z-40 border-b border-ink/10 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" aria-label="De Jadon Group, home" onClick={() => setMenuOpen(false)} className="block shrink-0 rounded-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orangeAction">
          <BrandLogo className="h-10 w-auto sm:h-12" />
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-0.5 lg:flex">
          {mainNavigation.map((item) => {
            const active = isActivePath(pathname, item.href);
            if (item.label === "Businesses") {
              return (
                <div key={item.href} ref={dropdownRef} className="relative">
                  <button
                    ref={dropdownButtonRef}
                    type="button"
                    aria-expanded={businessesOpen}
                    aria-controls={businessesOpen ? "desktop-business-links" : undefined}
                    className={`flex items-center gap-1.5 rounded-card min-h-11 px-2.5 py-3 text-sm font-semibold transition-colors xl:px-3 hover:text-orangeAction ${active ? "text-orangeAction underline decoration-2 underline-offset-8" : "text-stone-700"}`}
                    onClick={() => setBusinessesOpen((open) => !open)}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowDown") {
                        event.preventDefault();
                        setBusinessesOpen(true);
                        requestAnimationFrame(() => firstBusinessLinkRef.current?.focus());
                      }
                    }}
                  >
                    Businesses
                    <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${businessesOpen ? "rotate-180" : ""}`} />
                  </button>
                  {businessesOpen ? (
                    <div id="desktop-business-links" className="absolute left-0 top-full mt-2 max-h-[calc(100dvh-6rem)] w-64 overflow-y-auto rounded-card border border-ink/10 bg-white p-2 shadow-lg shadow-ink/10">
                      <Link aria-current={pathname === "/businesses" ? "page" : undefined} ref={firstBusinessLinkRef} href="/businesses" onClick={() => setBusinessesOpen(false)} className="block min-h-11 rounded-card px-3 py-3 text-sm font-semibold text-ink hover:bg-orange-50 hover:text-orangeAction">All Businesses</Link>
                      <div className="my-1 border-t border-ink/10" />
                      {businesses.map((business) => (
                        <Link key={business.href} href={business.href} aria-current={isActivePath(pathname, business.href) ? "page" : undefined} onClick={() => setBusinessesOpen(false)} className="block min-h-11 rounded-card px-3 py-3 text-sm font-medium text-stone-600 hover:bg-orange-50 hover:text-orangeAction">
                          {business.name}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-card min-h-11 px-2.5 py-3 text-sm font-semibold transition-colors xl:px-3 ${item.label === "Login" ? "ml-2 border border-orangeAction bg-orangeAction px-4 text-white hover:bg-orange-800" : active ? "text-orangeAction" : "text-stone-700 hover:text-orangeAction"}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <Link href="/login" aria-current={pathname === "/login" ? "page" : undefined} onClick={() => setMenuOpen(false)} className="ml-auto inline-flex min-h-11 items-center rounded-card bg-orangeAction px-4 text-sm font-semibold text-white hover:bg-orange-800 lg:hidden">Login</Link>
        <button
          ref={mobileMenuButtonRef}
          type="button"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? "mobile-navigation" : undefined}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-card text-forest hover:bg-stone-100 lg:hidden"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X aria-hidden="true" className="h-6 w-6" /> : <Menu aria-hidden="true" className="h-6 w-6" />}
        </button>
      </div>

      {menuOpen ? (
        <div id="mobile-navigation" className="absolute inset-x-0 top-full max-h-[calc(100dvh-4.75rem)] overflow-y-auto overscroll-contain border-t border-ink/10 bg-white px-4 py-3 shadow-lg lg:hidden">
          <nav aria-label="Mobile navigation" className="mx-auto grid max-w-7xl gap-0.5 sm:px-1">
            {mainNavigation.filter((item) => item.label !== "Login").map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <div key={item.href}>
                  {item.label === "Businesses" ? (
                    <div className="flex items-center">
                      <Link href={item.href} onClick={() => setMenuOpen(false)} aria-current={pathname === item.href ? "page" : undefined} className={`flex-1 rounded-card px-3 py-3 text-sm font-semibold ${active ? "text-orangeAction" : "text-stone-700 hover:text-orangeAction"}`}>Businesses</Link>
                      <button type="button" aria-label={mobileBusinessesOpen ? "Hide business pages" : "Show business pages"} aria-expanded={mobileBusinessesOpen} aria-controls={mobileBusinessesOpen ? "mobile-business-links" : undefined} className="flex h-11 w-11 items-center justify-center rounded-card text-stone-600 hover:bg-orange-50 hover:text-orangeAction" onClick={() => setMobileBusinessesOpen((open) => !open)}>
                        <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${mobileBusinessesOpen ? "rotate-180" : ""}`} />
                      </button>
                    </div>
                  ) : (
                    <Link href={item.href} onClick={() => setMenuOpen(false)} aria-current={active ? "page" : undefined} className={`block rounded-card px-3 py-3 text-sm font-semibold ${active ? "text-orangeAction" : "text-stone-700 hover:text-orangeAction"}`}>{item.label}</Link>
                  )}
                  {item.label === "Businesses" && mobileBusinessesOpen ? (
                    <div id="mobile-business-links" className="ml-3 grid border-l border-orangeAction/25 pl-3">
                      {businesses.map((business) => (
                        <Link key={business.href} href={business.href} onClick={() => setMenuOpen(false)} aria-current={isActivePath(pathname, business.href) ? "page" : undefined} className="min-h-11 rounded-card px-3 py-3 text-sm font-medium text-stone-600 hover:text-orangeAction">{business.name}</Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
