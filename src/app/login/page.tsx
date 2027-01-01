import { PortalAuthForm } from "@/components/portal-auth-form";
import { HeroBackground } from "@/components/hero-background";
import { SiteLayout } from "@/components/site-layout";
import { KeyRound, MailCheck } from "lucide-react";
import Link from "next/link";
import type { DashboardRole } from "@/types/site";
import { serviceConfiguration } from "@/lib/partner-services";
import { renderProduction } from "@/lib/partner-portal";
import { publicSiteOnly } from "@/lib/launch";
import { heroMedia } from "@/lib/hero-media";

type LoginPageProps = { searchParams?: Promise<{ role?: string; next?: string; mode?: string; ref?: string }> };

export const metadata = { title: "Your portal", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams: searchParamsPromise }: LoginPageProps) {
  const searchParams = await searchParamsPromise;
  const initialRole: DashboardRole = !publicSiteOnly && searchParams?.role === "client" ? "client" : "partner";

  return (
    <SiteLayout>
      <section className="bg-warm">
        <div className="mx-auto grid max-w-7xl items-start gap-4 px-4 py-5 sm:max-w-2xl sm:px-6 sm:py-8 lg:max-w-7xl lg:grid-cols-[0.92fr_1.08fr] lg:gap-16 lg:px-8 lg:py-20">
          <div className="lg:pt-5">
            <p className="hidden text-xs font-semibold lg:block uppercase tracking-[0.2em] text-orange-700">Welcome to De Jadon Group</p>
            <h1 className="max-w-lg text-3xl leading-tight lg:mt-4 lg:text-5xl">Account access</h1>
            <p className="mt-4 hidden max-w-md leading-7 text-stone-600 lg:block">{publicSiteOnly ? "Create your partner account or sign in to continue." : "Choose Partner for membership and referrals, or Client for your property and savings plans."}</p>
            <div className="relative isolate mt-8 hidden aspect-[1.65] overflow-hidden rounded-2xl border border-ink/10 bg-ink lg:block">
              <HeroBackground image={heroMedia.main} sizes="(min-width: 1024px) 45vw, 1px" />
            </div>
            <div className="mt-7 hidden gap-5 lg:grid lg:grid-cols-1 xl:grid-cols-2">
              {!publicSiteOnly && <div className="flex gap-3"><KeyRound aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-agriculture" /><p className="text-xs leading-6 text-stone-600"><span className="block font-semibold text-ink">Client access</span>Activate with the token supplied by our team.</p></div>}
              <div className="flex gap-3"><MailCheck aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-agriculture" /><p className="text-xs leading-6 text-stone-600"><span className="block font-semibold text-ink">Partner registration</span>Verify your email, add your details and choose a tier.</p></div>
            </div>
            <Link href="/contact" className="mt-6 hidden min-h-11 lg:inline-flex items-center gap-2 text-sm font-semibold text-orange-700 hover:underline">Need a hand? Talk to our team</Link>
          </div>
          <div className="min-w-0 rounded-2xl border border-ink/10 bg-white p-4 shadow-[0_12px_48px_-28px_rgba(36,31,25,0.3)] sm:p-8 lg:p-9">
            {(publicSiteOnly || renderProduction()) && <p className="mb-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-950">{!serviceConfiguration().email ? "New partner registrations are temporarily unavailable while verification email is being set up." : !serviceConfiguration().payments ? "Registration is open. Payment will be available shortly." : "You are on the live website. Registration payments are real."}</p>}
            <PortalAuthForm registrationPaused={(publicSiteOnly || renderProduction()) && !serviceConfiguration().email} hideRoleChooser={publicSiteOnly} initialRole={initialRole} initialMode={searchParams?.mode === "signup" ? "signup" : "signin"} referral={searchParams?.ref} nextPath={searchParams?.next} />
          </div>
          <Link href="/contact" className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-orangeAction underline lg:hidden">Need help? Contact our team</Link>
        </div>
      </section>
    </SiteLayout>
  );
}
