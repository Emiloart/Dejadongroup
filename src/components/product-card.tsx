import Link from "next/link";
import { ProductMedia } from "@/components/product-media";
import { getMarketplaceImage } from "@/lib/media-library";
import { brochurePackage, lagosDate, packageDeadline } from "@/lib/food-packages";
import { formatProductPrice, getMarketplaceCategoryName, type MarketplaceProduct } from "@/lib/marketplace-data";

export function ProductCard({ product }: { product: MarketplaceProduct }) {
  const availability = product.availability ?? "on-request";
  const item = brochurePackage(product);
  const closed = item && lagosDate() > packageDeadline;
  const canChoose = item && !closed && availability !== "out-of-stock";
  return (
    <article className="story-card min-w-0 rounded-2xl bg-warm/75 p-3 sm:p-4">
      <Link href={`/marketplace/${product.slug}`} className="group flex h-full flex-col rounded-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orangeAction">
        <ProductMedia name={product.name} alt={product.imageAlt} src={product.image || getMarketplaceImage(product.slug)} wide={!!item} />
        <div className="px-1 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="font-semibold text-agriculture">{item ? "Food packages · 2027" : getMarketplaceCategoryName(product.category)}</p>
            <span className={`rounded-full px-2.5 py-1 font-medium ${availability === "in-stock" ? "bg-agriculture/10 text-agriculture" : "bg-stone-100 text-stone-600"}`}>
              {closed ? "Closed" : canChoose ? "Daily or monthly" : availability === "in-stock" ? "In stock" : availability === "out-of-stock" ? "Out of stock" : "Check availability"}
            </span>
          </div>
          <h2 className="mt-3 text-xl font-semibold text-ink group-hover:text-orangeAction">{product.name}</h2>
          <p className="mt-2 line-clamp-2 text-sm leading-6 text-stone-600">{product.summary}</p>
        </div>
        <div className="mx-1 mt-auto flex flex-wrap items-center justify-between gap-3 pb-1">
          <p className="text-base font-semibold text-ink">
            {formatProductPrice(product)}
            {typeof product.price === "number" && product.unit ? <span className="ml-1 text-xs font-normal text-stone-500">/ {product.unit}</span> : null}
          </p>
          <span className="text-xs font-semibold text-orangeAction">{canChoose ? "Choose plan →" : "Details"}</span>
        </div>
      </Link>
    </article>
  );
}
