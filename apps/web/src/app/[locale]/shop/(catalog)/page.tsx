import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { listAllProducts } from "@/services";
import { loadStaticData } from "@/lib/static-data";
import { loadShippingMethods } from "@/lib/offered-methods";
import { loadOptionalReviews } from "@/lib/reviews";
import ShopReviews from "@/components/reviews/ShopReviews";
import SectionHeading from "@/components/ui/SectionHeading";
import ShopPromise from "@/components/shop/ShopPromise";
import ShopCatalog, { CatalogView } from "@/components/shop/ShopCatalog";
import { ALL_CATEGORIES } from "@/components/shop/CategoryFilter";

/**
 * Static. The API has it rebuilt whenever the catalogue or the stock changes
 * (`/api/revalidate`); the hourly regeneration only catches a missed call. The cart and the
 * product page check the stock live, and the checkout decides.
 */
export const revalidate = 3600;

/** The newest reviews shown at the end of the page; the rest are on `/shop/recenze`. */
const SHOP_PAGE_REVIEWS = 3;

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "shop" });
  return { title: t("title"), description: t("description") };
}

export default async function ShopPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "shop" });
  const [products, shippingMethods, reviews] = await Promise.all([
    loadStaticData("ShopPage", listAllProducts, []),
    loadShippingMethods("ShopPage"),
    loadOptionalReviews("ShopPage", { limit: SHOP_PAGE_REVIEWS }),
  ]);

  return (
    // The paper background and the heading of the home page's gallery.
    <section className="bg-paper">
      <div className="mx-auto max-w-6xl px-4 pt-10 pb-20 md:px-8 md:pt-16 md:pb-28">
        <SectionHeading
          as="h1"
          title={t("title")}
          subtitle={t("description")}
        />
        <div className="mt-5 mb-4 md:mt-8 md:mb-6">
          <ShopPromise shippingMethods={shippingMethods} />
        </div>

        {/* The static HTML holds every product; the browser then applies ?category= itself. */}
        <Suspense
          fallback={
            <CatalogView
              products={products}
              active={ALL_CATEGORIES}
              locale={locale}
            />
          }
        >
          <ShopCatalog products={products} locale={locale} />
        </Suspense>

        <ShopReviews page={reviews} />
      </div>
    </section>
  );
}
