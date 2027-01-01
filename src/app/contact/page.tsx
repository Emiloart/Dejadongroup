import { publicPageMetadata } from "@/lib/seo";
import { companyContact, salesWhatsapp, socialLinks } from "@/lib/site-data";
import { SocialIcon } from "@/components/social-icon";
import { EnquiryForm } from "@/components/enquiry-form";
import { ButtonLink } from "@/components/button-link";
import { FaqSection } from "@/components/faq-section";
import { OfficeMapPreview } from "@/components/office-map-preview";
import { PageHero } from "@/components/page-hero";
import { PageSection } from "@/components/page-section";
import { SectionHeader } from "@/components/section-header";
import { SiteLayout } from "@/components/site-layout";
import { renderProduction } from "@/lib/partner-portal";
import { serviceConfiguration } from "@/lib/partner-services";
import { publicSiteOnly } from "@/lib/launch";

const emailAddress = companyContact.email;

export const metadata = publicPageMetadata("/contact", "Contact us", "Contact De Jadon Group for business enquiries. Find our phone number, email, office address and working hours.");

export default function ContactPage() {
  return (
    <SiteLayout>
      <PageSection>
        <PageHero
          title="Let’s talk"
          eyebrow="Contact De Jadon Group"
          actions={
            <>
              <ButtonLink href="#enquiry">Write to us</ButtonLink>
              <ButtonLink href="tel:+2348070458759" variant="secondary">Call us</ButtonLink>
            </>
          }
        >
          <p>Get in touch with De Jadon Group for enquiries about Agriculture, Agro-Real Estate, Flexisave, the Partnership Program, or general company information.</p>
        </PageHero>
      </PageSection>
      <PageSection tinted>
        <div className="grid gap-10 md:grid-cols-2 lg:gap-24">
          <div id="enquiry">
            <SectionHeader title="How can we help?" />
            {publicSiteOnly || (renderProduction() && !serviceConfiguration().email) ? <>
              <p className="mb-5 mt-4 leading-7 text-stone-600">Email our team about a product, property or partnership. Please leave out passwords, bank details and identity documents.</p>
              <ButtonLink href={`mailto:${emailAddress}`}>Email our team</ButtonLink>
            </> : <>
              <p className="mb-5 mt-4 leading-7 text-stone-600">Choose a topic and send us a message. We’ll reply by email.</p>
              <EnquiryForm />
            </>}
          </div>
          <div>
            <SectionHeader title="Contact details" />
            <dl className="mt-8 space-y-7 text-base leading-7">
              <div>
                <dt className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Phone</dt>
                <dd><a className="inline-flex min-h-11 items-center text-lg text-ink underline decoration-ink/20 underline-offset-4 hover:text-orangeAction" href="tel:+2348070458759">08070458759</a></dd>
              </div>
              <div>
                <dt className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">WhatsApp marketplace / sales support</dt>
                <dd><a href={salesWhatsapp.href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-lg text-ink underline decoration-ink/20 underline-offset-4 hover:text-orangeAction"><SocialIcon platform="whatsapp" className="h-5 w-5 shrink-0" />{salesWhatsapp.phone}</a></dd>
              </div>
              <div>
                <dt className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Email</dt>
                <dd><a className="inline-flex min-h-11 items-center break-words text-lg text-ink underline decoration-ink/20 underline-offset-4 hover:text-orangeAction" href={`mailto:${emailAddress}`}>{emailAddress}</a></dd>
              </div>
              <div>
                <dt className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Office</dt>
                <dd className="max-w-md text-stone-700">{companyContact.office}</dd>
              </div>
              <div>
                <dt className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Working hours</dt>
                <dd className="text-stone-700">{companyContact.workingHours}</dd>
              </div>
            </dl>
            <OfficeMapPreview className="mt-7" />
            <section className="mt-9 pt-7" aria-label="Company social profiles">
              <h2 className="text-xl">Find us on social media</h2>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">{socialLinks.map((profile) => <li key={profile.platform}><a href={profile.href} target="_blank" rel="noreferrer" aria-label={profile.label} className="flex min-h-11 items-center gap-3 rounded-card px-2 py-2 text-sm text-stone-700 hover:bg-orange-50 hover:text-orange-700"><SocialIcon platform={profile.platform} className="h-5 w-5 shrink-0" /><span>{profile.handle}</span></a></li>)}</ul>
            </section>
          </div>
        </div>
      </PageSection>
      <FaqSection items={[
        { question: "How can I contact De Jadon Group?", answer: `Send a message using the form above, call 08070458759 or email ${emailAddress}.` },
        { question: "Where is your office?", answer: companyContact.office },
        { question: "What are your working hours?", answer: companyContact.workingHours },
        { question: "What can I enquire about?", answer: "Our team handles enquiries about Agriculture, Agro-Real Estate, Flexisave, the Partnership Program and general company information." }
      ]} />
    </SiteLayout>
  );
}
