import type { useTranslations } from "next-intl";

type T = ReturnType<typeof useTranslations>;

export const getHeroTranslations = (t: T) => ({
  headline: t("hero.headline"),
  subtitle: t("hero.subtitle"),
  shop: t("hero.shop"),
  gallery: t("hero.gallery"),
});

export const getAboutTranslations = (t: T) => ({
  title: t("about.title"),
  /** The admin may leave any of them empty. */
  paragraphs: [t("about.bio1"), t("about.bio2"), t("about.bio3")].filter(
    (paragraph) => paragraph.trim() !== "",
  ),
  photoAlt: t("about.photoAlt"),
  workshopAlt: t("about.workshopAlt"),
});

export const getGalleryTranslations = (t: T) => ({
  title: t("gallery.title"),
  subtitle: t("gallery.subtitle"),
  open: t("gallery.open"),
});

export const getCtaTranslations = (t: T) => ({
  title: t("cta.title"),
  subtitle: t("cta.subtitle"),
  button: t("cta.button"),
  soon: t("cta.soon"),
  soonLink: t("cta.soonLink"),
});

export const getContactTranslations = (t: T) => ({
  title: t("contact.title"),
  subtitle: t("contact.subtitle"),
  email: t("contact.email"),
  instagram: t("contact.instagram"),
});
