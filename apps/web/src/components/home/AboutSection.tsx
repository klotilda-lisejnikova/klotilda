import Image from "next/image";
import { useTranslations } from "next-intl";
import { getAboutTranslations } from "@/i18n/home";
import FadeIn from "@/components/ui/FadeIn";
import LichenMark from "@/components/ui/LichenMark";
import SectionHeading from "@/components/ui/SectionHeading";

interface Props {
  photo: string;
  /** Photos from the workshop, as many as the admin uploaded. */
  workshopPhotos: string[];
}

export default function AboutSection({ photo, workshopPhotos }: Props) {
  const t = useTranslations("home");
  const about = getAboutTranslations(t);

  return (
    <section id="about" className="scroll-mt-16 bg-[#fafaf8] py-14 md:py-24">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 md:grid-cols-2 md:items-center md:gap-16 md:px-8 lg:gap-20">
        <FadeIn>
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-md">
            <Image
              src={photo}
              alt={about.photoAlt}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
            />
          </div>
        </FadeIn>

        <FadeIn delay={0.1}>
          <SectionHeading title={about.title} />
          <div className="mt-6 space-y-4 text-base leading-relaxed text-stone-700 md:text-lg">
            {about.paragraphs.map((paragraph, index) => (
              <p key={index} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
          <p className="mt-6 flex items-center gap-3 font-serif text-2xl text-stone-800 italic">
            <LichenMark className="text-moss h-9 w-auto" />
            Klotilda
          </p>

          {workshopPhotos.length > 0 && (
            <div className="mt-8 grid grid-cols-2 gap-3">
              {workshopPhotos.map((src) => (
                <div
                  key={src}
                  className="relative aspect-square overflow-hidden rounded-md bg-stone-200"
                >
                  <Image
                    src={src}
                    alt={about.workshopAlt}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 50vw, 25vw"
                  />
                </div>
              ))}
            </div>
          )}
        </FadeIn>
      </div>
    </section>
  );
}
