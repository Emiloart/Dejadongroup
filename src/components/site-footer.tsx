import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { businesses } from "@/lib/site-data";
import { showPartnerAccess } from "@/lib/launch";
import { SocialLinks } from "@/components/social-links";

const footerLinkClass = "inline-flex min-h-11 items-center text-sm leading-6 text-white/85 transition-colors hover:text-orange-200";

export function SiteFooter() {
  return (
    <footer className="bg-forest text-white">
      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        <div className="grid gap-7 sm:gap-9 lg:grid-cols-[1fr_1.9fr] lg:gap-14">
          <div>
            <Link href="/" aria-label="De Jadon Group, home" className="inline-block rounded-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              <BrandLogo light className="h-12 w-auto" />
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-6 text-white/85">Creating opportunities in agriculture, productive land and structured savings.</p>
            <SocialLinks light className="-ml-2 mt-3 gap-1" />
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-x-7">
            <nav aria-label="Footer company">
              <h2 className="font-sans text-base font-bold text-white">Company</h2>
              <ul className="mt-2">
                <li><Link href="/about" className={footerLinkClass}>About us</Link></li>
                <li><Link href="/partnership-program" className={footerLinkClass}>Partnership Program</Link></li>
                <li><Link href="/contact" className={footerLinkClass}>Contact us</Link></li>
              </ul>
            </nav>
            <nav aria-label="Footer businesses">
              <h2 className="font-sans text-base font-bold text-white">Businesses</h2>
              <ul className="mt-2">
                {businesses.map((business) => <li key={business.href}><Link href={business.href} className={footerLinkClass}>{business.name}</Link></li>)}
              </ul>
            </nav>
            <nav aria-label="Footer explore" className="col-span-2 sm:col-span-1">
              <h2 className="font-sans text-base font-bold text-white">Explore</h2>
              <ul className="mt-2 grid grid-cols-2 gap-x-4 sm:grid-cols-1">
                <li><Link href="/marketplace" className={footerLinkClass}>Marketplace</Link></li>
                <li><Link href="/gallery" className={footerLinkClass}>Gallery</Link></li>
                <li><Link href="/#blogs-news" className={footerLinkClass}>Blog & news</Link></li>
                {showPartnerAccess && <li><Link href="/login" className={footerLinkClass}>Account login</Link></li>}
              </ul>
            </nav>
          </div>
        </div>
        <div className="mt-7 text-xs leading-6 text-white/75">
          © {new Date().getFullYear()} De Jadon Group. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
