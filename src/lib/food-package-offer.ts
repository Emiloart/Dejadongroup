import { createHash } from "node:crypto";
import { brochurePackage, lagosDate, packageDeadline, packageRates, packageSchedule, startMonths } from "@/lib/food-packages";
import { getPublishedProduct } from "@/lib/marketplace-store";
import type { PackageSnapshot, SavingsPlanConfig } from "@/lib/savings-types";

export const brochurePlanPrefix = "food-brochure-2027-";

// Resolve this again within the enrollment transaction. No amount, contents,
// fulfillment status, start date or plan identifier comes from the client.
export async function foodPackageOffer(input: Record<string, unknown>) {
  const { slug, frequency } = input;
  const month = startMonths.find((name) => name === input.month);
  if (typeof slug !== "string" || !month || (frequency !== "daily" && frequency !== "monthly")) return null;
  const product = await getPublishedProduct(slug);
  const today = lagosDate();
  if (!product || product.availability === "out-of-stock" || today > packageDeadline) return null;
  const item = brochurePackage(product);
  if (!item) return null;

  const { startDate, endDate, installments, contributionKobo, targetKobo } = packageSchedule(item, month, frequency);
  const snapshot = {
    offerId: slug, offerVersion: 1, productSlug: slug, name: product.name,
    image: product.image || null, imageAlt: product.imageAlt || product.name,
    description: product.description || product.summary, contents: item.contents.join("\n"),
    targetKobo, schedule: { startDate, endDate, installments },
    fulfillmentTerms: "After full payment, contact De Jadon Group to confirm collection arrangements. Your dashboard will show fulfillment updates.",
    fulfillmentStages: [{ id: "fulfilled", label: "Package received", final: true }]
  } satisfies PackageSnapshot;
  const terms = {
    name: `${product.name} · ${month} 2027 · ${frequency}`,
    service: "food_package_savings", status: "published", version: 1,
    contributionKobo, frequency, interval: 1, graceDays: 0, targetKobo: null,
    terms: `Your ${frequency} contribution adjusts to your confirmed payments and the time left through 30 November 2027. A late start or missed payment can increase the amount. You’ll see each amount before you pay. Staff approval and activation are required. Withdrawals are unavailable.`,
    consentText: "I accept the package contents, adjustable contribution schedule and fulfillment terms.",
    requirePhone: false, withdrawalsAllowed: false, withdrawalHoldDays: 0, minimumBalanceKobo: 0, withdrawalRequiresTarget: false
  } satisfies Omit<SavingsPlanConfig, "id" | "createdAt" | "updatedAt" | "updatedBy">;
  const rates = packageRates(item, month, today);
  const fingerprint = createHash("sha256").update(JSON.stringify({ snapshot, terms, rates })).digest("hex");
  return { snapshot, terms, rates, fingerprint, month, frequency, slug } as const;
}
