import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getHeroTranslations } from "@/i18n/home";

const BUTTON =
  "flex min-h-12 flex-1 items-center justify-center px-6 text-base transition-colors md:flex-none md:px-10";

/** The large photo with the headline; low enough for the next section to show under it. */
export default function HeroSection({
  photo,
  shop,
  gallery,
}: {
  photo: string;
  /** Whether the site shows the shop (open or paused). */
  shop: boolean;
  /** Whether the page has a gallery to scroll to. */
  gallery: boolean;
}) {
  const t = useTranslations("home");
  const hero = getHeroTranslations(t);

  return (
    <section
      id="hero"
      className="relative flex min-h-[27.5rem] flex-col justify-end overflow-hidden md:h-[70svh] md:max-h-[42rem]"
    >
      <Image
        src={photo}
        alt=""
        fill
        className="object-cover"
        sizes="100vw"
        priority
      />
      {/* Keeps the white text readable on any photo. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-b from-[#141c10]/20 to-[#141c10]/70"
      />

      <div className="relative mx-auto w-full max-w-6xl px-4 pt-24 pb-8 text-white md:px-8 md:pb-14">
        <p className="mb-3 text-xs tracking-[0.2em] uppercase md:text-sm">
          {hero.subtitle}
        </p>
        <h1 className="max-w-3xl font-serif text-[2.5rem] leading-[1.08] font-medium text-balance md:text-6xl lg:text-7xl">
          {hero.headline}
        </h1>
        <div className="mt-6 flex gap-3 md:mt-8">
          {shop && (
            <Link
              href="/shop"
              className={`${BUTTON} bg-moss hover:bg-moss-deep font-medium`}
            >
              {hero.shop}
            </Link>
          )}
          {gallery && (
            <a
              href="#gallery"
              className={`${BUTTON} border border-white/70 bg-white/15 hover:bg-white/25`}
            >
              {hero.gallery}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
