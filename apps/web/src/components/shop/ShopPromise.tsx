import { useLocale, useTranslations } from "next-intl";
import type { ShippingMethod } from "@/services";
import { methodText } from "@/lib/method-text";

/** What a visitor of the shop wants to know first: who makes the pieces and how they travel. */
export default function ShopPromise({
  shippingMethods,
}: {
  shippingMethods: ShippingMethod[];
}) {
  const t = useTranslations("shop.promise");
  const locale = useLocale();
  const methods = shippingMethods
    .map((method) => methodText(method, locale).name)
    .join(", ");
  const promises = [
    t("handmade"),
    t("original"),
    ...(methods ? [t("shipping", { methods })] : []),
  ];

  return (
    <ul className="flex flex-col gap-x-8 gap-y-2 border border-[#e3dacb] bg-[#fafaf8] px-4 py-3 text-sm text-stone-700 md:flex-row md:flex-wrap">
      {promises.map((promise) => (
        <li key={promise} className="flex gap-2">
          <span aria-hidden="true" className="text-moss">
            ✓
          </span>
          {promise}
        </li>
      ))}
    </ul>
  );
}
