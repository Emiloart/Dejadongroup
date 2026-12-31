import { brochurePackage, brochureProducts, packageMoney } from "@/lib/food-packages";

export const marketplaceCategories = [
  { slug: "fish", name: "Fish products" },
  { slug: "food-packages", name: "Food packages" },
  { slug: "crops", name: "Crops" },
  { slug: "livestock", name: "Poultry & livestock" },
  { slug: "other", name: "Other products" }
] as const;

export type MarketplaceCategory = (typeof marketplaceCategories)[number]["slug"];

export type MarketplaceProduct = {
  slug: string;
  name: string;
  category: MarketplaceCategory;
  summary: string;
  description?: string;
  price?: number | null;
  unit?: string;
  image?: string | null;
  imageAlt?: string;
  status?: "draft" | "published" | "archived";
  availability?: "in-stock" | "out-of-stock" | "on-request";
};

export function formatProductPrice(product: MarketplaceProduct) {
  const item = brochurePackage(product);
  if (item) return `From ${packageMoney(item.rates[0][0] * 100)}/day`;
  return typeof product.price === "number"
    ? new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 }).format(product.price)
    : "Price on enquiry";
}

export const marketplaceProducts: MarketplaceProduct[] = [
  { slug: "fish-heads", name: "Fish Heads", category: "fish", summary: "Ask our team about current cuts, quantities and availability." },
  { slug: "cutlets", name: "Cutlets", category: "fish", summary: "Ask our team about current cuts, quantities and availability." },
  { slug: "fish-tail", name: "Fish Tail", category: "fish", summary: "Ask our team about current cuts, quantities and availability." },
  ...brochureProducts
];

export function getMarketplaceProduct(slug: string) {
  return marketplaceProducts.find((product) => product.slug === slug);
}

// An old, untouched catalogue can still contain the original enquiry card.
// Keep it in storage for existing links to staff-managed offers.
export function isFoodPlaceholder(product: MarketplaceProduct) {
  return product.slug === "food-packages" && product.category === "food-packages" && product.name === "Food Packages"
    && product.summary === "Ask our team about current package options and contents."
    && !product.description && !product.image && product.price == null && !product.unit && product.availability === "on-request";
}

export function getMarketplaceCategoryName(slug: MarketplaceCategory) {
  return marketplaceCategories.find((category) => category.slug === slug)?.name ?? "Products";
}

export function getProductInquiryHref(product: Pick<MarketplaceProduct, "name">) {
  const subject = encodeURIComponent(`${product.name} enquiry for De Jadon Group`);
  const body = encodeURIComponent(`Hello De Jadon Group,\n\nI would like to ask about ${product.name}.\n\nQuantity needed: \nLocation: \nQuestions: `);
  return `mailto:dejadongroup@gmail.com?subject=${subject}&body=${body}`;
}
