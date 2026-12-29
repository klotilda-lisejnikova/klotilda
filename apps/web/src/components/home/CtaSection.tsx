"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getCtaTranslations } from "@/i18n/home";
import FadeIn from "@/components/ui/FadeIn";
import SectionHeading from "@/components/ui/SectionHeading";
import { useShopStatus } from "@/components/shop/ShopStatusProvider";

/** A word about the shop while the page has no pieces of it to show: hidden, or sold out. */
export default function CtaSection() {
  const t = useTranslations("home");
  const cta = getCtaTranslations(t);
  const { mode } = useShopStatus();

  return (
    <section className="bg-[#e8dece] py-14 md:py-24">
      <FadeIn className="mx-auto max-w-2xl px-4 text-center">
        <SectionHeading title={cta.title} subtitle={cta.subtitle} />
        {mode !== "hidden" ? (
          <Link
            href="/shop"
            className="bg-moss hover:bg-moss-deep mt-8 inline-flex min-h-12 items-center px-10 text-base font-medium text-[#fafaf8] transition-colors"
          >
            {cta.button}
          </Link>
        ) : (
          <div className="mt-8 flex flex-col items-center gap-2 text-base">
            <span className="text-stone-700">{cta.soon}</span>
            <a
              href="#contact"
              className="py-1 text-stone-800 underline underline-offset-4 transition-colors hover:text-stone-950"
            >
              {cta.soonLink}
            </a>
          </div>
        )}
      </FadeIn>
    </section>
  );
}
