import type { Migration } from '@eleansphere/be-core';

/**
 * The home page's headline and a third paragraph about the artist become rows the admin edits,
 * starting from what the translation files said (no third paragraph). Safe to run again (an edited
 * row is left alone). Frozen: it uses nothing from the domain or the web.
 */
const TEXTS = [
  {
    key: 'home.hero.headline',
    text_cs: 'Drobné radůstky ručně z Prahy, každá jen jednou',
    text_en: 'Small handmade joys from Prague, each made only once',
  },
  { key: 'home.about.bio3', text_cs: '', text_en: null },
];

/** Ids like the API's own: the model prefix and 32 hex characters. */
const INSERT_TEXT = `INSERT INTO "SiteTexts" ("id", "key", "text_cs", "text_en", "createdAt", "updatedAt")
  VALUES ('stx' || md5(random()::text || clock_timestamp()::text), $key, $text_cs, $text_en, now(), now())
  ON CONFLICT ("key") DO NOTHING`;

export const homeTexts: Migration = {
  name: '2026-12-29-home-texts',
  async up({ sequelize }) {
    for (const text of TEXTS) await sequelize.query(INSERT_TEXT, { bind: text });
  },
};
