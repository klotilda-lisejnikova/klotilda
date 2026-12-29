import { setRequestLocale } from "next-intl/server";
import HeroSection from "@/components/home/HeroSection";
import LatestSection from "@/components/home/LatestSection";
import AboutSection from "@/components/home/AboutSection";
import GallerySection from "@/components/home/GallerySection";
import CtaSection from "@/components/home/CtaSection";
import ContactSection from "@/components/home/ContactSection";
import { listAllProducts, listGallery, listSiteImages } from "@/services";
import { mediaUrl } from "@/lib/media-url";
import { newestOnSale } from "@/lib/newest-products";
import { loadShopStatus } from "@/lib/shop-state";
import { loadStaticData } from "@/lib/static-data";

// Regenerate the landing page (incl. the gallery) at most every 10 minutes.
export const revalidate = 600;

/** The site's own photos, shown until the admin uploads others. */
const DEFAULT_HERO_PHOTO = "/images/bg_hero.jpg";
const DEFAULT_ABOUT_PHOTO = "/images/klotilda_about.webp";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { mode } = await loadShopStatus(locale);
  const shop = mode !== "hidden";
  const [galleryItems, images, products] = await Promise.all([
    loadStaticData("HomePage", listGallery, []),
    loadStaticData("HomePage", listSiteImages, {}),
    shop ? loadStaticData("HomePage", listAllProducts, []) : [],
  ]);
  const latest = newestOnSale(products);
  const { hero, about, workshop1, workshop2 } = images;
  const workshopPhotos = [workshop1, workshop2].flatMap((photo) =>
    photo ? mediaUrl(photo.url) : [],
  );

  return (
    <>
      <HeroSection
        photo={hero ? mediaUrl(hero.url) : DEFAULT_HERO_PHOTO}
        shop={shop}
        gallery={galleryItems.some((item) => item.images.length > 0)}
      />
      {latest.length > 0 && <LatestSection products={latest} />}
      <AboutSection
        photo={about ? mediaUrl(about.url) : DEFAULT_ABOUT_PHOTO}
        workshopPhotos={workshopPhotos}
      />
      <GallerySection items={galleryItems} />
      {latest.length === 0 && <CtaSection />}
      <ContactSection />
    </>
  );
}
