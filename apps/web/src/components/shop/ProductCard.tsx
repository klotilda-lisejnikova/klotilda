"use client";

import { useState } from "react";
import { mediaUrl } from "@/lib/media-url";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { Product } from "@/services";
import { maxQuantity, useCart, useCartStore } from "@/store/cart.store";
import { useShopStatus } from "@/components/shop/ShopStatusProvider";
import StockLabel from "@/components/shop/StockLabel";
import { categoryName } from "@/lib/category";
import { productText } from "@/lib/product-text";

interface Props {
  product: Product;
  locale: string;
  /** How wide the photo shows, for the browser to pick a file by (`sizes` of an image). */
  photoSizes: string;
  /** On screen at once (the first row): its photo loads before the rest. */
  eager?: boolean;
  /** Tags the photo with the category, where pieces of several stand together. */
  showCategory?: boolean;
}

const BAG_ICON = "M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z";
const CHECK_ICON = "M5 13l4 4L19 7";

function ButtonIcon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.75}
        d={path}
      />
    </svg>
  );
}

/** Adds the piece from its card: a strip that rises on hover, a round button on touch screens. */
function QuickAdd({ product, name }: { product: Product; name: string }) {
  const t = useTranslations("shop");
  const addItem = useCartStore((state) => state.addItem);
  const cartLine = useCart().find((item) => item.productId === product.id);
  // "In the cart" once there is no piece left to add.
  const full = !!cartLine && cartLine.quantity >= maxQuantity(product);
  const label = full
    ? t("inCart")
    : cartLine
      ? t("addAnotherShort")
      : t("addShort");

  return (
    <button
      type="button"
      onClick={() => addItem(product)}
      disabled={full}
      aria-label={`${label}: ${name}`}
      className="bg-moss hover:bg-moss-deep focus-visible:outline-moss absolute z-10 flex items-center justify-center gap-2 text-sm text-[#fafaf8] transition-all duration-200 ease-out focus-visible:outline-2 disabled:bg-stone-600 pointer-coarse:right-2 pointer-coarse:bottom-2 pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:rounded-full pointer-coarse:shadow-md pointer-fine:inset-x-0 pointer-fine:bottom-0 pointer-fine:translate-y-full pointer-fine:py-3 pointer-fine:opacity-0 pointer-fine:group-hover:translate-y-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:translate-y-0 pointer-fine:focus-visible:opacity-100"
    >
      <ButtonIcon path={full ? CHECK_ICON : BAG_ICON} />
      <span className="pointer-coarse:hidden">{label}</span>
    </button>
  );
}

/**
 * A product in the grid: a 4:5 photo, the whole name, the price and the stock under it. Hovering
 * shows the second photo, when there is one. The name's link covers the card; the button that
 * adds to the cart lies above it.
 */
export default function ProductCard({
  product,
  locale,
  photoSizes,
  eager = false,
  showCategory = false,
}: Props) {
  const t = useTranslations("shop");
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const { mode } = useShopStatus();

  const name = productText(product, "name", locale);
  const inStock = product.stockCount > 0;
  const photos = product.images.filter((img) => !failed.has(img.id));
  const [first, second] = photos;

  const markFailed = (id: string) => setFailed((p) => new Set([...p, id]));

  return (
    <article className="group relative">
      <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-stone-200">
        {first && (
          <Image
            src={mediaUrl(first.url)}
            alt=""
            fill
            sizes={photoSizes}
            priority={eager}
            className={`object-cover ${inStock ? "" : "opacity-50 grayscale"}`}
            onError={() => markFailed(first.id)}
          />
        )}
        {/* Only a mouse can hover: hidden (so never downloaded) on touch screens. */}
        {second && inStock && (
          <Image
            src={mediaUrl(second.url)}
            alt=""
            fill
            sizes={photoSizes}
            className="hidden object-cover opacity-0 transition-opacity duration-500 pointer-fine:block pointer-fine:group-hover:opacity-100"
            onError={() => markFailed(second.id)}
          />
        )}

        {showCategory && product.category && (
          <span className="absolute top-2 left-2 bg-[#fafaf8]/95 px-2 py-0.5 text-xs text-stone-700">
            {categoryName(product.category, locale)}
          </span>
        )}

        {!inStock && (
          <span className="absolute top-1/2 left-1/2 -translate-1/2 bg-stone-900 px-3 py-1 text-xs whitespace-nowrap text-white">
            {t("soldOut")}
          </span>
        )}

        {inStock && mode === "open" && (
          <QuickAdd product={product} name={name} />
        )}
      </div>

      <h3 className="mt-3 font-serif text-xl leading-tight font-semibold text-stone-800">
        <Link
          href={`/shop/${product.id}`}
          className="group-hover:text-moss-deep focus-visible:outline-moss line-clamp-2 transition-colors after:absolute after:inset-0 after:rounded-md focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4"
        >
          {name}
        </Link>
      </h3>
      <p className="mt-1 text-base font-medium text-stone-800 tabular-nums">
        {product.price.toLocaleString("cs-CZ")}&nbsp;{t("currency")}
      </p>
      <p className="mt-0.5 text-sm">
        <StockLabel stockCount={product.stockCount} />
      </p>
    </article>
  );
}
