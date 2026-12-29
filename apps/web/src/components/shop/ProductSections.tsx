import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { PaymentMethod, Product, ShippingMethod } from "@/services";
import { methodText } from "@/lib/method-text";
import { productText } from "@/lib/product-text";

/** One section that opens on a click. */
function Section({
  title,
  open = false,
  children,
}: {
  title: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="group border-b border-stone-200">
      <summary className="hover:text-moss-deep flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 text-base font-medium text-stone-800 [&::-webkit-details-marker]:hidden">
        {title}
        <span
          aria-hidden="true"
          className="text-xl font-light text-stone-600 group-open:rotate-45"
        >
          +
        </span>
      </summary>
      <div className="pb-5 leading-relaxed whitespace-pre-line text-stone-700">
        {children}
      </div>
    </details>
  );
}

/** Names with prices ("Zásilkovna 99 Kč"), one a line. */
function PriceList({
  title,
  rows,
}: {
  title: string;
  rows: { name: string; price: string }[];
}) {
  if (rows.length === 0) return null;
  return (
    <div>
      <dt className="text-sm text-stone-600">{title}</dt>
      {rows.map(({ name, price }) => (
        <dd key={name} className="flex justify-between gap-4">
          <span>{name}</span>
          <span className="shrink-0 tabular-nums">{price}</span>
        </dd>
      ))}
    </div>
  );
}

interface Props {
  product: Product;
  shippingMethods: ShippingMethod[];
  paymentMethods: PaymentMethod[];
}

/**
 * What a buyer asks before ordering: dimensions and material, delivery and payment, care. The
 * first and the last show only when the admin wrote them.
 */
export default function ProductSections({
  product,
  shippingMethods,
  paymentMethods,
}: Props) {
  const t = useTranslations("shop");
  const locale = useLocale();
  const details = productText(product, "details", locale);
  const care = productText(product, "care", locale);

  const price = (amount: number) =>
    amount === 0
      ? t("sections.free")
      : `${amount.toLocaleString("cs-CZ")}\u00a0${t("currency")}`;
  const shipping = shippingMethods.map((method) => ({
    name: methodText(method, locale).name,
    price: price(method.price),
  }));
  const payment = paymentMethods.map((method) => ({
    name: methodText(method, locale).name,
    price: price(method.fee),
  }));

  return (
    <div className="mt-8 border-t border-stone-200">
      {details && (
        <Section title={t("sections.details")} open>
          {details}
        </Section>
      )}
      {shipping.length + payment.length > 0 && (
        <Section title={t("sections.delivery")}>
          <dl className="space-y-3">
            <PriceList title={t("sections.shipping")} rows={shipping} />
            <PriceList title={t("sections.payment")} rows={payment} />
          </dl>
        </Section>
      )}
      {care && <Section title={t("sections.care")}>{care}</Section>}
    </div>
  );
}
