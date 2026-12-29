"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@eleansphere/entity-core";
import { useTranslations } from "next-intl";
import { getProduct, type Product } from "@/services";
import AddToCartButton from "@/components/shop/AddToCartButton";
import StockLabel from "@/components/shop/StockLabel";

/**
 * Price, availability and the add-to-cart button. The page around it may be served from cache;
 * this part looks at the shop again once the page is open, so a piece sold meanwhile shows as
 * sold out straight away.
 */
export default function ProductPurchase({ product }: { product: Product }) {
  const t = useTranslations("shop");
  const [live, setLive] = useState(product);

  useEffect(() => {
    let cancelled = false;
    getProduct(product.id)
      .then((fresh) => !cancelled && setLive(fresh))
      .catch((err: unknown) => {
        // Withdrawn since the page was cached: nothing left to buy.
        if (!cancelled && err instanceof ApiError && err.isNotFound) {
          setLive((current) => ({ ...current, stockCount: 0 }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [product.id]);

  return (
    <>
      <p className="mt-3 text-2xl font-medium text-stone-800 tabular-nums">
        {live.price.toLocaleString("cs-CZ")}&nbsp;{t("currency")}
      </p>
      <p className="mt-1 mb-5 text-base">
        <StockLabel stockCount={live.stockCount} />
      </p>
      <AddToCartButton product={live} />
    </>
  );
}
