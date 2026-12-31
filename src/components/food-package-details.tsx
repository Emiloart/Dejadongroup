import { Check } from "lucide-react";
import { ButtonLink } from "@/components/button-link";
import { FoodPackagePicker } from "@/components/food-package-picker";
import { ProductMedia } from "@/components/product-media";
import { SectionHeader } from "@/components/section-header";
import { getCurrentClient } from "@/lib/client-auth";
import { foodDashboard, lagosDate, packageDeadline, startMonths, type FoodPackage } from "@/lib/food-packages";
import type { MarketplaceProduct } from "@/lib/marketplace-data";
import { foodPackageAccess } from "@/lib/savings-store";
import { salesWhatsapp } from "@/lib/site-data";

export async function FoodPackageDetails({ product, item, selection }: {
  product: MarketplaceProduct;
  item: FoodPackage;
  selection?: { month?: string; frequency?: string };
}) {
  const today = lagosDate();
  const client = await getCurrentClient();
  const access = client ? await foodPackageAccess(client.id) : "available";
  const closed = today > packageDeadline;
  const currentMonth = today >= "2027-01-01" ? Math.min(6, Number(today.slice(5, 7)) - 1) : 0;
  const initialMonth = startMonths.find((name) => name === selection?.month) ?? startMonths[currentMonth];

  return (
    <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_0.9fr] lg:grid-rows-[auto_1fr] lg:gap-x-14">
      <ProductMedia name={product.name} alt={product.imageAlt} src={product.image ?? null} wide priority sizes="(max-width: 1024px) 100vw, 50vw" />
      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <SectionHeader title={product.name} eyebrow="Food package savings · 2027" as="h1">
          <p>{product.description || product.summary}</p>
        </SectionHeader>
        {access === "enrolled" ? (
          <div className="mt-5 space-y-4">
            <p>You already have an open food package. You can track one package at a time.</p>
            <ButtonLink href={foodDashboard}>View my package</ButtonLink>
          </div>
        ) : access === "blocked" ? (
          <div className="mt-5 space-y-4">
            <p>Food Package Savings is unavailable on this account. Contact support for help with access.</p>
            <ButtonLink href="/dashboard/client/support">Contact support</ButtonLink>
          </div>
        ) : closed || product.availability === "out-of-stock" ? (
          <p className="mt-6 font-semibold">{closed ? "Contributions ended on 30 November 2027." : "This package is out of stock."}</p>
        ) : (
          <FoodPackagePicker item={item} today={today} initialMonth={initialMonth} initialFrequency={selection?.frequency === "monthly" ? "monthly" : "daily"} signedIn={!!client} />
        )}
        <div className="mt-4 flex flex-wrap gap-x-5 text-sm font-semibold text-agriculture">
          <a className="inline-flex min-h-11 items-center hover:underline" href={`${salesWhatsapp.href}?text=${encodeURIComponent(`Hello, I have a question about the ${product.name} package.`)}`} target="_blank" rel="noreferrer">WhatsApp sales support</a>
          <a className="inline-flex min-h-11 items-center hover:underline" href="/contact">Contact our team</a>
        </div>
      </div>
      <div className="lg:col-start-1 lg:row-start-2">
        <h2 className="text-2xl font-semibold text-forest">What’s included</h2>
        <ul className="mt-3 grid gap-x-5 sm:grid-cols-2">
          {item.contents.map((line) => (
            <li key={line} className="flex gap-2 border-b border-forest/10 py-2.5 text-sm">
              <Check aria-hidden className="mt-1 h-4 w-4 shrink-0 text-agriculture" />{line}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
