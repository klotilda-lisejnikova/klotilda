import { useTranslations } from "next-intl";
import { instagramUrl } from "@klotilda/domain";
import { getContactTranslations } from "@/i18n/home";
import FadeIn from "@/components/ui/FadeIn";
import SectionHeading from "@/components/ui/SectionHeading";

const CARD =
  "hover:border-moss hover:text-moss-deep flex min-h-14 items-center gap-4 border border-stone-300 px-5 text-base break-all text-stone-800 transition-colors md:min-w-80";

export default function ContactSection() {
  const t = useTranslations("home");
  const contact = getContactTranslations(t);

  return (
    <section id="contact" className="scroll-mt-16 bg-[#fafaf8] py-14 md:py-24">
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <FadeIn className="mb-8 md:mb-10 md:text-center">
          <SectionHeading title={contact.title} subtitle={contact.subtitle} />
        </FadeIn>

        <FadeIn
          delay={0.1}
          className="flex flex-col gap-3 md:flex-row md:justify-center md:gap-5"
        >
          <a href={`mailto:${contact.email}`} className={CARD}>
            <svg
              aria-hidden="true"
              className="shrink-0"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="4" width="20" height="16" rx="3" />
              <path d="M2 7.5 10.5 13a2.5 2.5 0 0 0 3 0L22 7.5" />
            </svg>
            {contact.email}
          </a>
          <a
            href={instagramUrl(contact.instagram)}
            target="_blank"
            rel="noopener noreferrer"
            className={CARD}
          >
            <svg
              aria-hidden="true"
              className="shrink-0"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="2" width="20" height="20" rx="6" />
              <circle cx="12" cy="12" r="4" />
              <circle
                cx="17.5"
                cy="6.5"
                r="0.8"
                fill="currentColor"
                stroke="none"
              />
            </svg>
            <span className="sr-only">Instagram </span>
            {contact.instagram}
          </a>
        </FadeIn>
      </div>
    </section>
  );
}
