import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { DashboardRoleSwitcher } from "@/components/dashboard-role-switcher";
import { WorkspaceMenu } from "@/components/workspace-menu";
import type { DashboardRole } from "@/types/site";

type AccountLink = { label: string; href: string };

type AccountShellProps = {
  role: DashboardRole;
  page: string;
  navigation: (AccountLink & { page: string })[];
  sectionLabel: string;
  sections: AccountLink[];
  signOut: ReactNode;
  children: ReactNode;
};

export function AccountShell({ role, page, navigation, sectionLabel, sections, signOut, children }: AccountShellProps) {
  const title = role === "client" ? "Client account" : "Partner dashboard";
  const current = navigation.find((item) => item.page === page)?.label;
  return (
    <Suspense fallback={<p className="p-6" role="status">Loading dashboard…</p>}>
      <div className="min-h-screen bg-warm text-ink lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
        <a href="#account-main" className="skip-link sr-only focus:not-sr-only">Skip to {role} dashboard</a>
        <aside aria-label={title} className="group account-nav bg-forest text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:px-5 lg:py-7">
          <div className="flex items-center justify-between gap-4 border-b border-white/20 px-4 py-3 lg:border-0 lg:p-0">
            <Link href="/" aria-label="De Jadon Group, home"><BrandLogo light className="h-11 w-auto" /></Link>
            <div className="lg:hidden">{signOut}</div>
          </div>
          <WorkspaceMenu label={current ? title + " · " + current : title}>
            <DashboardRoleSwitcher role={role} />
            <nav aria-label={title + " pages"} className="grid gap-1 border-t border-white/20 p-3 sm:grid-cols-2 lg:grid-cols-1 lg:border-0 lg:px-0">
              {navigation.map((item) => (
                <Link key={item.href} href={item.href} aria-current={page === item.page ? "page" : undefined}
                  className={`flex min-h-12 items-center rounded-card border-l-4 px-3 py-2 text-sm font-semibold ${page === item.page ? "border-orange-300 bg-white/15" : "border-transparent text-stone-200 hover:bg-white/10 hover:text-white"}`}>
                  {item.label}
                </Link>
              ))}
            </nav>
            {sections.length > 0 && (
              <nav aria-label={sectionLabel} className="border-t border-white/20 px-4 py-4 lg:px-0">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-orange-200">{sectionLabel}</p>
                <div className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-1">
                  {sections.map((item) => <a key={item.href} href={item.href} className="flex min-h-11 items-center border-b border-white/10 py-2 text-sm text-stone-200 hover:text-white hover:underline">{item.label}</a>)}
                </div>
              </nav>
            )}
            <Link href="/" className="flex min-h-12 items-center px-4 text-sm font-semibold text-white hover:underline lg:px-0">Visit website</Link>
          </WorkspaceMenu>
        </aside>
        <div className="min-w-0">
          <header className="hidden border-b border-ink/10 lg:block">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-10 py-3">
              <p className="text-sm text-stone-600">{title}{current && <><span aria-hidden="true" className="px-2">/</span><strong className="text-ink">{current}</strong></>}</p>
              {signOut}
            </div>
          </header>
          <main tabIndex={-1} id="account-main" className="mx-auto max-w-6xl px-4 pb-16 pt-7 sm:px-8 lg:px-10 lg:pt-12">{children}</main>
        </div>
      </div>
    </Suspense>
  );
}
