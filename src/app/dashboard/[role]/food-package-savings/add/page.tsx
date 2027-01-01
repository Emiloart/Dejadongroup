import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ClientDashboardLayout } from "@/components/client-dashboard-layout";
import { FoodPackageConfirmation } from "@/components/food-package-confirmation";
import { PackageContributions } from "@/components/package-contributions";
import { ProductMedia } from "@/components/product-media";
import { getCurrentClient } from "@/lib/client-auth";
import { foodPackageOffer } from "@/lib/food-package-offer";
import { foodCatalogue, foodDashboard, packageReviewHref } from "@/lib/food-packages";
import { foodPackageAccess } from "@/lib/savings-store";
import { savingsCheckout } from "@/lib/savings-channels";

export const dynamic = "force-dynamic";
export const metadata = { title: "Review food package · Client" };

export default async function ReviewFoodPackage({ params, searchParams }: {
  params: Promise<{ role: string }>;
  searchParams: Promise<{ slug?: string; month?: string; frequency?: string }>;
}) {
  if ((await params).role !== "client") notFound();
  const offer = await foodPackageOffer(await searchParams);
  if (!offer) redirect(foodCatalogue);
  const { snapshot, terms, fingerprint, slug, month, frequency, rates } = offer;
  const client = await getCurrentClient();
  if (!client) redirect(`/login?role=client&next=${encodeURIComponent(packageReviewHref(slug, month, frequency))}`);
  if (!client.verified) redirect("/dashboard/client");
  const access = await foodPackageAccess(client.id);
  if (access === "blocked") redirect("/dashboard/client/support");
  if (access === "enrolled") redirect(foodDashboard);

  return (
    <ClientDashboardLayout page="review-package">
      <div className="mx-auto max-w-3xl">
        <Link href={foodCatalogue} className="inline-flex min-h-11 items-center text-sm font-semibold text-agriculture">← All food packages</Link>
        <h1 className="mt-3 text-3xl text-forest sm:text-4xl">Add {snapshot.name} to your dashboard?</h1>
        <p className="mt-3 text-sm leading-6 text-stone-600">This request will appear under Food Package Savings for <strong>{client.fullName}</strong>. Adding a package won’t charge you.</p>
        <article className="mt-6 rounded-2xl border border-forest/10 bg-white p-5 sm:p-7">
          <div className="grid items-center gap-5 sm:grid-cols-[13rem_1fr]">
            <ProductMedia name={snapshot.name} src={snapshot.image} alt={snapshot.imageAlt} wide sizes="(max-width: 640px) 90vw, 208px" />
            <div>
              <PackageContributions rates={rates} frequency={frequency} percent={0} />
              <p className="mt-3 text-sm text-stone-600">1 {month} – 30 November 2027</p>
            </div>
          </div>
          <h2 className="mt-6 border-t pt-5 text-xl">What’s included</h2>
          <ul className="mt-3 grid list-disc gap-x-6 gap-y-1 pl-5 text-sm leading-6 sm:grid-cols-2">
            {snapshot.contents.split("\n").map((line) => <li key={line}>{line}</li>)}
          </ul>
          <div className="mt-5 space-y-2 rounded-xl bg-warm p-4 text-sm leading-6">
            <p>{terms.terms}</p>
            <p>{snapshot.fulfillmentTerms}</p>
            <p className="font-semibold text-orange-900">{savingsCheckout() ? "Only test payments are enabled. No real money will be collected." : "Online payments are currently unavailable. You can still submit your request."}</p>
          </div>
          <FoodPackageConfirmation slug={slug} month={month} frequency={frequency} fingerprint={fingerprint} consentText={terms.consentText} />
        </article>
      </div>
    </ClientDashboardLayout>
  );
}
