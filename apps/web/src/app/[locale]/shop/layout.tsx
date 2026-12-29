import { setRequestLocale } from "next-intl/server";
import PausedNotice from "@/components/shop/PausedNotice";
import { requireShop } from "@/lib/shop-state";

/** The shop, its products and reviews: only while the shop isn't hidden. */
export default async function ShopLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireShop(locale);

  return (
    <>
      <PausedNotice className="border-x-0 border-t-0 text-center" />
      {children}
    </>
  );
}
