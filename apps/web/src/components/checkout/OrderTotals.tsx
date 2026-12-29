import { useTranslations } from "next-intl";
import { cartTotal, type CartItem } from "@/store/cart.store";
import type { CheckoutData } from "./types";

/** What the order comes to with the methods chosen so far. */
export const orderTotal = (items: CartItem[], data: CheckoutData): number =>
  cartTotal(items) + data.shippingPrice + data.paymentFee;

/** The pieces, the shipping and the payment fee added up; a method shows once it is chosen. */
export default function OrderTotals({
  items,
  data,
}: {
  items: CartItem[];
  data: CheckoutData;
}) {
  const t = useTranslations("checkout");
  const price = (amount: number) =>
    `${amount.toLocaleString("cs-CZ")}\u00a0${t("currency")}`;

  return (
    <dl className="flex flex-col gap-2 text-sm text-stone-700 tabular-nums">
      <div className="flex justify-between gap-4">
        <dt>{t("overview.items")}</dt>
        <dd>{price(cartTotal(items))}</dd>
      </div>
      {data.shippingMethod && (
        <div className="flex justify-between gap-4">
          <dt>
            {t("summary.shipping")}: {data.shippingName}
          </dt>
          <dd className="shrink-0">
            {data.shippingPrice === 0
              ? t("shipping.free")
              : price(data.shippingPrice)}
          </dd>
        </div>
      )}
      {data.paymentMethod && (
        <div className="flex justify-between gap-4">
          <dt>
            {t("summary.payment")}: {data.paymentName}
          </dt>
          {data.paymentFee > 0 && (
            <dd className="shrink-0">{price(data.paymentFee)}</dd>
          )}
        </div>
      )}
      <div className="flex justify-between gap-4 border-t border-[#ddd3c2] pt-2 text-base font-semibold text-stone-900">
        <dt>{t("summary.total")}</dt>
        <dd>{price(orderTotal(items, data))}</dd>
      </div>
    </dl>
  );
}
