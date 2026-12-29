"use client";

import { useEffect, useRef, useState } from "react";
import { mediaUrl } from "@/lib/media-url";
import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { getGalleryTranslations } from "@/i18n/home";
import FadeIn from "@/components/ui/FadeIn";
import Lightbox, { type LightboxSlide } from "@/components/ui/Lightbox";
import SectionHeading from "@/components/ui/SectionHeading";
import { categoryName } from "@/lib/category";
import type { GalleryItem } from "@/services";

/** Photos shown at first; a longer gallery opens whole with a button. */
const FIRST_PHOTOS = 9;

/** The gallery's works that have a photo, as the lightbox shows them. */
function toSlides(items: GalleryItem[], locale: string): LightboxSlide[] {
  return items.flatMap((item) => {
    const photo = item.images[0];
    if (!photo) return [];
    const title =
      locale === "en" && item.title_en ? item.title_en : item.title_cs;
    return {
      id: item.id,
      src: mediaUrl(photo.url),
      alt: title,
      caption: title,
      label: item.category ? categoryName(item.category, locale) : undefined,
    };
  });
}

/** One photo of the mosaic; its title shows on hover and focus, and in the lightbox. */
function GalleryPhoto({
  slide,
  openLabel,
  onOpen,
}: {
  slide: LightboxSlide;
  openLabel: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${openLabel}: ${slide.alt}`}
      className="group focus-visible:outline-moss relative block h-full w-full cursor-zoom-in overflow-hidden rounded-md bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <Image
        src={slide.src}
        alt=""
        fill
        className="object-cover transition-transform duration-500 pointer-fine:group-hover:scale-[1.03]"
        sizes="(min-width: 1152px) 360px, (min-width: 768px) 33vw, 50vw"
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 hidden bg-linear-to-t from-black/65 to-transparent px-4 pt-12 pb-3 text-left font-serif text-xl text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 pointer-fine:block"
      >
        {slide.caption}
      </span>
    </button>
  );
}

/** The gallery as a mosaic, in the order the API answers: the admin's rows one after the other. */
export default function GallerySection({ items }: { items: GalleryItem[] }) {
  const t = useTranslations("home");
  const labels = getGalleryTranslations(t);
  const slides = toSlides(items, useLocale());
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const grid = useRef<HTMLDivElement>(null);

  // The button is gone once pressed: the focus goes on to the first photo it brought.
  useEffect(() => {
    if (!showAll) return;
    const photos = grid.current?.querySelectorAll("button");
    photos?.[FIRST_PHOTOS]?.focus({ preventScroll: true });
  }, [showAll]);

  if (slides.length === 0) return null;
  const shown = showAll ? slides : slides.slice(0, FIRST_PHOTOS);

  return (
    <section id="gallery" className="bg-paper scroll-mt-16 py-14 md:py-24">
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <FadeIn className="mb-6 md:mb-10">
          <SectionHeading title={labels.title} subtitle={labels.subtitle} />
        </FadeIn>

        <div className="mosaic">
          <div ref={grid} className="mosaic-grid">
            {shown.map((slide, index) => (
              <div key={slide.id} className="mosaic-item">
                <GalleryPhoto
                  slide={slide}
                  openLabel={labels.open}
                  onOpen={() => setOpenIndex(index)}
                />
              </div>
            ))}
          </div>
        </div>

        {shown.length < slides.length && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="hover:border-moss hover:text-moss-deep min-h-12 border border-stone-400 px-8 text-base text-stone-700 transition-colors"
            >
              {t("gallery.showAll", { count: slides.length })}
            </button>
          </div>
        )}
      </div>

      <Lightbox
        slides={slides}
        index={openIndex}
        onClose={() => setOpenIndex(null)}
      />
    </section>
  );
}
