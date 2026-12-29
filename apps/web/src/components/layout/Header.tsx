import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import CartDrawer from "@/components/shop/CartDrawer";
import Navigation from "./Navigation";

/** `shop`: whether the site shows the shop (open or paused). */
export default async function Header({ shop }: { shop: boolean }) {
  const t = await getTranslations("nav");

  const links = [
    { href: "/#about", label: t("about") },
    { href: "/#gallery", label: t("gallery") },
    ...(shop ? [{ href: "/shop", label: t("shop") }] : []),
    { href: "/#contact", label: t("contact") },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-stone-200 bg-[#FAFAF8] md:bg-[#FAFAF8]/95 md:backdrop-blur-sm print:hidden">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-8">
        <Link
          href="/"
          className="wordmark-moss font-serif text-2xl font-semibold tracking-[0.14em]"
        >
          KLOTILDA
        </Link>
        <div className="flex items-center gap-2 md:gap-5">
          {/* The cart stands left of the phone's menu button, right of the desktop links. */}
          <div className="md:order-1">{shop && <CartDrawer />}</div>
          <Navigation links={links} />
        </div>
      </div>
    </header>
  );
}
