import { WorkspaceMenu } from "@/components/workspace-menu";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { AdminSignOut } from "@/components/admin-sign-out";
import { AdminReauthenticate } from "@/components/admin-reauthenticate";
import { adminSections, type AdminSectionId } from "@/lib/admin-data";
import { currentAdmin } from "@/lib/admin-auth";
import { can } from "@/lib/admin-permissions";
export async function AdminShell({ section, children }: { section: AdminSectionId; children: ReactNode }) {
  const admin = await currentAdmin(); if (!admin) return null;
  const allowed = adminSections.filter((item) => !item.permission || can(admin, item.permission));
  return <Suspense fallback={<p className="p-6" role="status">Loading workspace…</p>}>
    <div className="admin-workspace min-h-screen bg-warm text-ink lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <a href="#main-content" className="skip-link sr-only focus:not-sr-only">Skip to main content</a>
      <aside aria-label="Staff navigation" className="hidden bg-ink px-5 py-6 text-white lg:block lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto">
        <Link href="/admin"><BrandLogo light className="h-11 w-auto" /></Link>
        <p className="mt-4 break-words text-sm">{admin.name}</p><p className="mt-1 text-xs text-stone-300">{admin.roles.map((role) => role.replaceAll("_", " ")).join(" · ")}</p>
        <nav aria-label="Admin sections" className="mt-6 space-y-1">{allowed.map((item, index) => <div key={item.id} className="shrink-0">{index > 0 && item.department !== allowed[index - 1].department ? <p className="mb-2 mt-6 hidden text-xs font-bold uppercase tracking-widest text-orange-200 lg:block">{item.department}</p> : null}<Link aria-current={item.id === section ? "page" : undefined} href={item.href} className={`block rounded-lg px-3 py-3 text-sm ${item.id === section ? "border-l-4 border-orange-300 bg-white/15 font-semibold text-orange-100" : "text-stone-200 hover:bg-white/10"}`}>{item.label}</Link></div>)}</nav>
        <div className="mt-8 flex flex-wrap gap-4 text-sm"><Link href="/">View website</Link><AdminSignOut /></div>
      </aside>
      <header className="bg-ink px-2 py-2 text-white lg:hidden">
        <WorkspaceMenu label={allowed.find(item => item.id === section)?.label ?? "Staff workspace"}>
          <div className="max-h-[70dvh] overflow-y-auto overscroll-contain px-2 py-3">
            <p className="pb-3 text-sm">{admin.name} · {admin.roles.map(role=>role.replaceAll("_"," ")).join(", ")}</p>
            <nav aria-label="Staff workspaces" className="grid gap-1 sm:grid-cols-2">{allowed.map(item=>
              <Link key={item.id} href={item.href} aria-current={item.id===section?"page":undefined} className={item.id===section?"rounded-lg border-l-4 border-orange-300 bg-white/15 px-3 py-3 font-semibold":"px-3 py-3"}>{item.label}</Link>)}</nav>
            <div className="mt-2 flex flex-wrap items-center justify-between border-t border-white/20 pt-2"><Link href="/">View website</Link><AdminSignOut /></div>
          </div>
        </WorkspaceMenu>
      </header>
      <main id="main-content" tabIndex={-1} className="min-w-0 px-4 py-5 sm:px-8 lg:p-10"><div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-ink/15 pb-3"><p className="text-xs font-semibold uppercase tracking-widest text-stone-500">{adminSections.find((item) => item.id === section)?.department}</p><AdminReauthenticate /></div>{children}</main>
    </div>
  </Suspense>;
}
