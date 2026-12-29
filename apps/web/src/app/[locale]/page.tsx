import { setRequestLocale } from "next-intl/server";
import HeroSection from "@/components/home/HeroSection";
import AboutSection from "@/components/home/AboutSection";
import GallerySection from "@/components/home/GallerySection";
import CtaSection from "@/components/home/CtaSection";
import ContactSection from "@/components/home/ContactSection";
import { listGallery, listSiteImages } from "@/services";
import { mediaUrl } from "@/lib/media-url";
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
  const [galleryItems, { hero, about }] = await Promise.all([
    loadStaticData("HomePage", listGallery, []),
    loadStaticData("HomePage", listSiteImages, {}),
  ]);

  return (
    <>
      <HeroSection photo={hero ? mediaUrl(hero.url) : DEFAULT_HERO_PHOTO} />
      <AboutSection photo={about ? mediaUrl(about.url) : DEFAULT_ABOUT_PHOTO} />
      <GallerySection items={galleryItems} />
      <CtaSection />
      <ContactSection />
    </>
  );
}
