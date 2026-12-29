import { cache } from "react";
import { notFound } from "next/navigation";
import { ApiError } from "@eleansphere/entity-core";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getProduct, listAllProducts, type Product } from "@/services";
import { loadStaticData } from "@/lib/static-data";
import { categoryName } from "@/lib/category";
import { loadPaymentMethods, loadShippingMethods } from "@/lib/offered-methods";
import { productText } from "@/lib/product-text";
import { relatedProducts } from "@/lib/related-products";
import { loadOptionalReviews } from "@/lib/reviews";
import ReviewCard from "@/components/reviews/ReviewCard";
import ProductGallery from "@/components/shop/ProductGallery";
import ProductSections from "@/components/shop/ProductSections";
import ProductStrip from "@/components/shop/ProductStrip";
import ProductPurchase from "@/components/shop/ProductPurchase";

/**
 * Rendered on the first visit, then served from the cache until the API has it rebuilt
 * (`/api/revalidate`), or at the latest after an hour. Price and stock are looked up again in
 * the browser (`ProductPurchase`).
 */
export const revalidate = 3600;

/**
 * Every product on offer is rendered at build time. That matters for Czech: its URLs carry no
 * prefix and reach the page through the next-intl rewrite, and a page first rendered behind a
 * rewrite was served uncached by `next start`. Products added later render on their first visit.
 */
export async function generateStaticParams() {
  const products = await loadStaticData("ProductPage", listAllProducts, []);
  return products.map((product) => ({ id: product.id }));
}

/**
 * One API call per render for the metadata and the page. A missing product 404s here, in the
 * metadata, so the status is still 404. Any other failure is rethrown: the cache then keeps the
 * last good page instead of storing a 404 for an existing product.
 */
const loadProduct = cache(async (id: string): Promise<Product> => {
  try {
    return await getProduct(id);
  } catch (err) {
    if (err instanceof ApiError && err.isNotFound) notFound();
    throw err;
  }
});

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { locale, id } = await params;
  const product = await loadProduct(id);
  return { title: productText(product, "name", locale) };
}

export default async function ProductDetailPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "shop" });
  const tReviews = await getTranslations({ locale, namespace: "reviews" });

  const product = await loadProduct(id);
  const [reviews, products, shippingMethods, paymentMethods] =
    await Promise.all([
      loadOptionalReviews("ProductPage", { productId: id }),
      loadStaticData("ProductPage", listAllProducts, []),
      loadShippingMethods("ProductPage"),
      loadPaymentMethods("ProductPage"),
    ]);

  const name = productText(product, "name", locale);
  const description = productText(product, "description", locale);
  const related = relatedProducts(product, products);

  return (
    <section className="mx-auto max-w-6xl px-4 pt-6 pb-16 md:px-8 md:pt-10 md:pb-24">
      {/* Back */}
      <Link
        href={
          product.category
            ? { pathname: "/shop", query: { category: product.category.slug } }
            : "/shop"
        }
        className="hover:text-moss mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm text-stone-700 transition-colors md:mb-6"
      >
        <svg
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M15 19l-7-7 7-7"
          />
        </svg>
        {t("title")}
        {product.category && ` · ${categoryName(product.category, locale)}`}
      </Link>

      <div className="grid gap-6 md:grid-cols-2 md:gap-14">
        <ProductGallery images={product.images} alt={name} />

        {/* Info */}
        <div className="min-w-0 wrap-anywhere">
          <h1 className="font-serif text-4xl leading-[1.05] font-medium text-stone-800 md:text-5xl">
            {name}
          </h1>
          <ProductPurchase product={product} />
          {description && (
            <p className="mt-7 leading-relaxed whitespace-pre-line text-stone-700">
              {description}
            </p>
          )}
          <ProductSections
            product={product}
            shippingMethods={shippingMethods}
            paymentMethods={paymentMethods}
          />
        </div>
      </div>

      {/* Reviews of orders that held this very piece; other pieces' reviews would mislead. */}
      {reviews.data.length > 0 && (
        <div className="mt-16 border-t border-stone-200 pt-12">
          <h2 className="font-serif text-2xl font-medium text-stone-800">
            {tReviews("product")}
          </h2>
          <div className="mt-6 space-y-5">
            {reviews.data.map((review) => (
              <ReviewCard key={review.id} review={review} showItems={false} />
            ))}
          </div>
        </div>
      )}

      {related.length > 0 && (
        <div className="mt-16 border-t border-stone-200 pt-12">
          <h2 className="mb-6 font-serif text-3xl font-medium text-stone-800">
            {t("related")}
          </h2>
          <ProductStrip products={related} locale={locale} />
        </div>
      )}
    </section>
  );
}
