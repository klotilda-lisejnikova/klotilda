import type { Metadata } from "next";
import { Cormorant_Garamond, Geist } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { routing } from "@/i18n/routing";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import AddedToCart from "@/components/shop/AddedToCart";
import ShopStatusProvider from "@/components/shop/ShopStatusProvider";
import { loadShopStatus } from "@/lib/shop-state";

// Absolute links in the page metadata (the share preview image, opengraph-image.jpg next to this
// file) point here; klotilda.cz redirects to www.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.klotilda.cz";

// `latin-ext` holds the Czech letters with a caron.
const geist = Geist({
  subsets: ["latin", "latin-ext"],
  variable: "--font-geist",
});
const cormorant = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  variable: "--font-cormorant",
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: t("title"),
      template: `%s | Klotilda`,
    },
    description: t("description"),
    icons: {
      icon: [
        { url: "/icon.svg", type: "image/svg+xml" },
        { url: "/favicon.ico", sizes: "any" },
      ],
      apple: "/apple-icon.png",
    },
    openGraph: {
      title: t("title"),
      description: t("description"),
      locale: locale === "cs" ? "cs_CZ" : "en_US",
      siteName: "Klotilda",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description"),
    },
  };
}

/**
 * Both languages are known at build time. Together with `setRequestLocale` below (and in every
 * page) this lets next-intl render statically — without it every page was rendered on every
 * request and `revalidate` was ignored.
 */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();
  const shopStatus = await loadShopStatus(locale);
  const shop = shopStatus.mode !== "hidden";

  return (
    <html lang={locale}>
      <body
        className={`${geist.variable} ${cormorant.variable} font-sans antialiased`}
      >
        <NextIntlClientProvider messages={messages}>
          <ShopStatusProvider status={shopStatus}>
            <div className="flex min-h-screen flex-col overflow-x-clip">
              <Header shop={shop} />
              <main className="flex-1">{children}</main>
              <Footer shop={shop} />
            </div>
            {shop && <AddedToCart />}
          </ShopStatusProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
