import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { mediaUrl } from "@/lib/media-url";
import { cartCount, itemName, type CartItem } from "@/store/cart.store";
import OrderTotals, { orderTotal } from "./OrderTotals";
import type { CheckoutData } from "./types";

interface Props {
  items: CartItem[];
  data: CheckoutData;
}

/** The ordered pieces and what they come to. */
function OverviewContent({ items, data }: Props) {
  const t = useTranslations("checkout");
  const locale = useLocale();

  return (
    <>
      <ul className="mb-5 flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.productId} className="flex items-center gap-3 text-sm">
            <div className="relative h-16 w-13 shrink-0 overflow-hidden rounded-sm bg-stone-200">
              {item.image && (
                <Image
                  src={mediaUrl(item.image)}
                  alt=""
                  fill
                  sizes="52px"
                  className="object-cover"
                />
              )}
            </div>
            <span className="flex-1 text-stone-800">
              {itemName(item, locale)}
              {item.quantity > 1 && ` × ${item.quantity}`}
            </span>
            <span className="shrink-0 text-stone-800 tabular-nums">
              {(item.price * item.quantity).toLocaleString("cs-CZ")}&nbsp;
              {t("currency")}
            </span>
          </li>
        ))}
      </ul>
      <OrderTotals items={items} data={data} />
    </>
  );
}

/** On a phone: one line with the total above the steps, which opens to the whole order. */
export function OrderOverviewLine({ items, data }: Props) {
  const t = useTranslations("checkout");
  return (
    <details className="bg-paper group border-b border-[#e3dacb] lg:hidden">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-4 text-base text-stone-800 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          {t("overview.show", { count: cartCount(items) })}
          <svg
            aria-hidden="true"
            className="text-moss-deep h-4 w-4 transition-transform group-open:rotate-180"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            viewBox="0 0 24 24"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
        <span className="font-semibold tabular-nums">
          {orderTotal(items, data).toLocaleString("cs-CZ")}&nbsp;
          {t("currency")}
        </span>
      </summary>
      <div className="px-4 pt-1 pb-5">
        <OverviewContent items={items} data={data} />
      </div>
    </details>
  );
}

/** On a wide screen: the order beside the form, in view while the form scrolls. */
export function OrderOverviewAside({ items, data }: Props) {
  const t = useTranslations("checkout");
  return (
    <aside className="bg-paper sticky top-24 hidden self-start p-6 lg:block">
      <h2 className="mb-5 font-serif text-2xl font-medium text-stone-800">
        {t("overview.title")}
      </h2>
      <OverviewContent items={items} data={data} />
    </aside>
  );
}
