import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Product } from "@/services";
import FadeIn from "@/components/ui/FadeIn";
import SectionHeading from "@/components/ui/SectionHeading";
import ProductStrip from "@/components/shop/ProductStrip";

/** The newest pieces on sale, right under the hero. */
export default function LatestSection({ products }: { products: Product[] }) {
  const t = useTranslations("home");
  const locale = useLocale();

  return (
    <section className="bg-paper py-12 md:py-20">
      <FadeIn className="mx-auto max-w-6xl px-4 md:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 md:mb-10">
          <SectionHeading
            title={t("latest.title")}
            subtitle={t("cta.subtitle")}
          />
          <Link
            href="/shop"
            className="text-moss-deep py-2 text-sm underline underline-offset-4 hover:text-stone-900"
          >
            {t("latest.all")}
          </Link>
        </div>
        <ProductStrip products={products} locale={locale} />
      </FadeIn>
    </section>
  );
}
