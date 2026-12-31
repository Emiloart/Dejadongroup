import type { Metadata } from "next";
import Link from "next/link";
import { Package } from "lucide-react";
import { PageSection } from "@/components/page-section";
import { ProductCard } from "@/components/product-card";
import { SectionHeader } from "@/components/section-header";
import { SiteLayout } from "@/components/site-layout";
import { marketplaceCategories } from "@/lib/marketplace-data";
import { storefrontProducts } from "@/lib/marketplace-store";
import { siteUrl } from "@/lib/seo";
import { salesWhatsapp } from "@/lib/site-data";
import { SocialIcon } from "@/components/social-icon";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: siteUrl("/marketplace") },
  title: "Marketplace",
  description: "Browse De Jadon Group products, view prices and availability, and enquire directly with our team."
};

const filters = [
  { label: "All products", href: "/marketplace", category: undefined },
  ...marketplaceCategories.map((category) => ({ label: category.name, href: `/marketplace?category=${category.slug}`, category: category.slug }))
];

type MarketplacePageProps = { searchParams?: Promise<{ category?: string }> };

export default async function MarketplacePage({ searchParams: searchParamsPromise }: MarketplacePageProps) {
  const searchParams = await searchParamsPromise;
  const category = marketplaceCategories.find((item) => item.slug === searchParams?.category)?.slug;
  const publishedProducts = await storefrontProducts();
  const products = category ? publishedProducts.filter((product) => product.category === category) : publishedProducts;

  return (
    <SiteLayout>
      <section className="bg-warm">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 px-5 py-6 sm:px-6 sm:py-12 lg:flex-row lg:items-end lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-agriculture">Products from De Jadon Group</p>
            <h1 className="section-heading mt-3 text-forest">Marketplace</h1>
            <p className="mt-4 max-w-xl leading-7 text-stone-600">Browse farm products or choose a 2027 food package. Add a package to your client dashboard to track daily or monthly contributions through 30 November.</p>
          </div>
          <Link href="/businesses/agriculture" className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-agriculture hover:text-orangeAction lg:self-auto">About our agriculture business</Link>
        </div>
      </section>
      <section id="products" className="bg-white">
        <div className="mx-auto max-w-7xl px-5 pb-14 pt-5 sm:px-6 sm:pb-16 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-5">
          <nav aria-label="Product categories" className="flex flex-wrap gap-2">
            {filters.map((filter) => {
              const selected = category === filter.category;
              return <a key={filter.href} href={`${filter.href}#products`} aria-current={selected ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-full px-3 py-2 sm:px-4 text-sm font-semibold transition-colors ${selected ? "bg-forest text-white" : "bg-stone-100 text-stone-600 hover:bg-agriculture/10 hover:text-agriculture"}`}>{filter.label}</a>;
            })}
          </nav>
          <a href={salesWhatsapp.href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-agriculture hover:text-orange-700"><SocialIcon platform="whatsapp" className="h-5 w-5" />WhatsApp sales support</a>
          <span role="status" className="text-sm text-stone-500">{products.length} {products.length === 1 ? "product" : "products"}{category ? ` in ${marketplaceCategories.find((item) => item.slug === category)?.name.toLowerCase()}` : ""}</span>
        </div>
        {products.length ? <div className="mt-2 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => <ProductCard key={product.slug} product={product} />)}
        </div> : <div className="py-16 text-center">
          <Package aria-hidden="true" className="mx-auto h-8 w-8 text-agriculture" strokeWidth={1.5} />
          <h2 className="mt-5 text-2xl font-semibold text-ink">{category ? "No products in this category yet" : "Products are being added"}</h2>
          <p className="mx-auto mt-3 max-w-md leading-7 text-stone-600">{category ? "Browse the full catalogue or contact our team about what you need." : "Please check back soon, or contact our team to ask about available products."}</p>
          <a href={category ? "/marketplace#products" : "/contact"} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-orangeAction">{category ? "View all products" : "Contact our team"}</a>
        </div>}
        </div>
      </section>
      <PageSection>
        <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr] lg:gap-20">
          <SectionHeader title="How it works" eyebrow="Marketplace" />
          <ol className="grid gap-6 sm:grid-cols-3">
            {[
              ["01", "Choose a product", "Browse the catalogue and open a product for more details."],
              ["02", "Choose a plan or enquire", "For a food package, choose a start month and payment schedule. For other products, send your quantity and location."],
              ["03", "Track your package", "Sign in to confirm your package. Follow staff approval, contributions and fulfillment in Food Package Savings."]
            ].map(([number, title, description]) => (
              <li key={number} className="pt-5">
                <span className="text-sm font-semibold text-orangeAction">{number}</span>
                <h3 className="mt-3 text-lg font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-7 text-stone-600">{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </PageSection>
    </SiteLayout>
  );
}
