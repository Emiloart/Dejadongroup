import { withPartnerData } from "@/lib/database";
import { publicPageMetadata } from "@/lib/seo";
import { heroMedia } from "@/lib/hero-media";
import { FaqSection } from "@/components/faq-section";
import { ButtonLink } from "@/components/button-link";
import { PageHero } from "@/components/page-hero";
import { PageSection } from "@/components/page-section";
import { SectionHeader } from "@/components/section-header";
import { SiteLayout } from "@/components/site-layout";
import { getPublicPartnerTiers } from "@/lib/partner-store";
import { showPartnerAccess } from "@/lib/launch";
import { partnerMoney } from "@/lib/partner-types";

export const metadata = publicPageMetadata("/partnership-program", "Partnership Program", "Explore De Jadon Group’s Partnership Program, available tiers, registration process and referral opportunities.");

export const dynamic = "force-dynamic";
export default async function PartnershipProgramPage({ searchParams: searchParamsPromise }: { searchParams?: Promise<{ ref?: string }> }) {
  const searchParams = await searchParamsPromise;
  const tiers = await withPartnerData(() => getPublicPartnerTiers());
  const register = `/login?role=partner&mode=signup${searchParams?.ref ? `&ref=${encodeURIComponent(searchParams.ref.slice(0, 40))}` : ""}`;
  return (
    <SiteLayout>
      <PageHero image={heroMedia.partner} title="Partnership Program" eyebrow="De Jadon Group" actions={!showPartnerAccess ? <ButtonLink href="/contact">Ask about partnerships</ButtonLink> : <ButtonLink href={register}>Become a partner</ButtonLink>}>
          <p>Introduce De Jadon Group to a prospective customer. When that person becomes a paying client, the partner receives a 10% commission from the company.</p>
      </PageHero>
      <PageSection tinted>
        <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <SectionHeader title="How referrals work" eyebrow="Partnership Program" />
          <div>
            <ol className="space-y-1">
              <li className="flex gap-5 py-5 text-stone-600"><span className="font-semibold text-orangeAction">01</span>Introduce De Jadon Group to a prospective client.</li>
              <li className="flex gap-5 py-5 text-stone-600"><span className="font-semibold text-orangeAction">02</span>The prospect becomes a paying client.</li>
              <li className="flex gap-5 py-5 text-stone-600"><span className="font-semibold text-orangeAction">03</span>The company pays the partner a 10% commission.</li>
            </ol>
            <p className="mt-7 text-sm leading-7 text-stone-600">Registration has two stages: create your account and verify your email, then add your personal details, select a tier and complete the applicable payment. Promo codes are checked against your selected tier.</p>
            {!showPartnerAccess ? <p className="mt-5 font-semibold text-forest">Online registration is not open yet. Please contact our team for information.</p> : <div className="mt-5 flex flex-wrap gap-4"><ButtonLink href={register}>Register as a partner</ButtonLink><ButtonLink href="/login?role=partner" variant="secondary">Partner sign in</ButtonLink></div>}
          </div>
        </div>
      </PageSection>
      {showPartnerAccess && <PageSection><SectionHeader title="Partner tiers" eyebrow="Choose your membership" /><div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{tiers.map((tier) => <article key={tier.id} className="min-w-0 rounded-card border border-ink/10 bg-white p-6"><h3 className="break-words text-2xl">{tier.name}</h3><p className="mt-3 text-2xl">{partnerMoney(tier.feeKobo)}</p><p className="mt-3 whitespace-pre-line break-words text-sm leading-7 text-stone-600">{tier.description}</p>{tier.benefits.length ? <ul className="mt-5 space-y-3">{tier.benefits.map((benefit) => <li key={benefit.id} className="break-words text-sm"><span className="font-semibold">✓ {benefit.title}</span>{benefit.summary ? <p className="mt-1 text-xs leading-6 text-stone-600">{benefit.summary}</p> : null}</li>)}</ul> : null}<div className="mt-6"><ButtonLink href={register} variant="secondary">Start registration</ButtonLink></div></article>)}</div>{!tiers.length ? <p className="mt-5 text-sm leading-7 text-stone-600">The team is preparing the available tiers. You can create and verify your account now, then return to select a tier when registration options are published.</p> : null}<p className="mt-7 max-w-3xl text-sm leading-7 text-stone-600">A valid promo covering the entire registration fee requires a refundable ₦100 eligibility payment. Its refund is requested immediately after payment confirmation. Registered partners can upgrade by paying the difference between current tier prices.</p></PageSection>}
      <FaqSection items={[
        { question: "How do I register as a partner?", answer: "Create an account with your name, email and password, then verify your email. After verification, add your personal details, choose an available tier and complete the applicable payment." },
        { question: "How is my registration fee determined?", answer: "Your selected tier determines the registration fee and benefits. Available tiers and their current prices are shown above. A promo code must meet the eligibility rules for that tier before its discount is applied." },
        { question: "What happens if a promo code covers the entire registration fee?", answer: "A valid promo covering the entire registration fee requires a refundable ₦100 eligibility payment. Its refund is requested immediately after payment confirmation." },
        { question: "Can I upgrade my partner tier?", answer: "Registered partners can initiate an upgrade from their dashboard by paying the difference between the current prices of their tier and the higher tier. The new tier’s benefits become available after successful payment confirmation." },
        { question: "How does the referral commission work?", answer: "Introduce De Jadon Group to a prospective client. When that person becomes a paying client, the company pays the partner a 10% commission." }
      ]} />
    </SiteLayout>
  );
}
