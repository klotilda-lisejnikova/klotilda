import { setRequestLocale } from "next-intl/server";
import { requireShop } from "@/lib/shop-state";

/** The checkout: only while the shop isn't hidden. */
export default async function CheckoutLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireShop(locale);
  return children;
}
