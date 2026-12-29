import type { Migration } from '@eleansphere/be-core';

/**
 * Four more of the website's texts become rows the admin edits, starting from what the translation
 * files said. Safe to run again (an edited row is left alone). Frozen: it uses nothing from the
 * domain or the web.
 */
const TEXTS = [
  {
    key: 'metadata.title',
    text_cs: 'Klotilda — Originální keramika, výšivky a linoryty',
    text_en: 'Klotilda — Original Ceramics, Embroidery & Linocuts',
  },
  { key: 'home.cta.soon', text_cs: 'E-shop právě dokončujeme', text_en: 'The shop is coming soon' },
  {
    key: 'shop.description',
    text_cs: 'Originální ručně vyráběná díla',
    text_en: 'Original handmade works',
  },
  {
    key: 'footer.tagline',
    text_cs: 'Keramika, linoryty a výšivky',
    text_en: 'Original ceramics, embroidery and linocuts',
  },
];

/** Ids like the API's own: the model prefix and 32 hex characters. */
const INSERT_TEXT = `INSERT INTO "SiteTexts" ("id", "key", "text_cs", "text_en", "createdAt", "updatedAt")
  VALUES ('stx' || md5(random()::text || clock_timestamp()::text), $key, $text_cs, $text_en, now(), now())
  ON CONFLICT ("key") DO NOTHING`;

export const moreSiteTexts: Migration = {
  name: '2026-12-29-more-site-texts',
  async up({ sequelize }) {
    for (const text of TEXTS) await sequelize.query(INSERT_TEXT, { bind: text });
  },
};
