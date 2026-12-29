"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { listAllProducts, type Product } from "@/services";
import { newestOnSale } from "@/lib/newest-products";
import ProductStrip from "@/components/shop/ProductStrip";

/** The checkout with nothing in the cart: the newest pieces on sale instead of a dead end. */
export default function EmptyCheckout() {
  const t = useTranslations("checkout");
  const locale = useLocale();
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    let current = true;
    listAllProducts()
      .then((all) => {
        if (current) setProducts(newestOnSale(all));
      })
      // The link to the shop is enough without them.
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);

  return (
    <div className="mx-auto min-h-[60vh] max-w-6xl px-4 py-14 md:px-8 md:py-20">
      <div className="text-center">
        <h1 className="font-serif text-4xl font-medium text-stone-800">
          {t("emptyCart")}
        </h1>
        <Link
          href="/shop"
          className="bg-moss hover:bg-moss-deep mt-6 inline-flex min-h-12 items-center px-8 text-base font-medium text-[#fafaf8] transition-colors"
        >
          {t("goToShop")}
        </Link>
      </div>
      {products.length > 0 && (
        <div className="mt-14">
          <ProductStrip products={products} locale={locale} />
        </div>
      )}
    </div>
  );
}
