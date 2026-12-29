"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { itemName, useCartStore, type CartItem } from "@/store/cart.store";

/** Long enough to read and reach the buttons; the cart's badge stays after it. */
const SHOWN_MS = 8000;
/** The way the notice offers: no use on that page itself. */
const CHECKOUT_PATH = "/checkout";

/** The notice itself; it closes on its own, but not under the pointer or while it has the focus. */
function Notice({ item, onClose }: { item: CartItem; onClose: () => void }) {
  const t = useTranslations("shop.added");
  const tCart = useTranslations("cart");
  const locale = useLocale();
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held) return;
    const timer = setTimeout(onClose, SHOWN_MS);
    return () => clearTimeout(timer);
  }, [item, held, onClose]);

  return (
    <div
      className="border-moss fixed inset-x-0 bottom-0 z-40 border-t-2 bg-[#eef2e8] px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(38,46,32,0.18)] md:inset-x-auto md:right-6 md:bottom-6 md:w-96 md:border-2"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div className="flex items-start justify-between gap-4">
        <p className="text-base text-stone-800">
          <span className="font-medium">✓ {t("title")}</span>
          <br />
          <span className="text-sm">{itemName(item, locale)}</span>
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="-mt-2 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center text-2xl leading-none text-stone-700"
        >
          ×
        </button>
      </div>
      <div className="mt-3 flex gap-3">
        <button
          type="button"
          onClick={onClose}
          className="border-moss text-moss-deep min-h-12 flex-1 border bg-white px-3 text-sm"
        >
          {tCart("continueShopping")}
        </button>
        <Link
          href={CHECKOUT_PATH}
          onClick={onClose}
          className="bg-moss hover:bg-moss-deep flex min-h-12 flex-1 items-center justify-center px-3 text-sm font-medium text-[#fafaf8] transition-colors"
        >
          {t("checkout")}
        </Link>
      </div>
    </div>
  );
}

/** Says that a piece went into the cart, with the way on: back to the shop or to the checkout. */
export default function AddedToCart() {
  const added = useCartStore((state) => state.lastAdded);
  const dismiss = useCartStore((state) => state.dismissAdded);
  const pathname = usePathname();

  // Another page means the visitor went on.
  useEffect(() => dismiss, [pathname, dismiss]);

  return (
    <div role="status" className="print:hidden">
      {added && pathname !== CHECKOUT_PATH && (
        <Notice item={added} onClose={dismiss} />
      )}
    </div>
  );
}
