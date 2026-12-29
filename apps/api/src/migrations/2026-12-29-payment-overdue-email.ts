import type { Migration } from '@eleansphere/be-core';

/**
 * The wording of the artist's notice that an unpaid order is about to be cancelled. Safe to run
 * again (an edited e-mail is left alone). Frozen: it uses nothing from the domain, whose defaults
 * may change later.
 */
const TEMPLATE = {
  key: 'payment-overdue',
  subject: 'Nezaplacená objednávka {{vs}} se brzy zruší',
  heading: 'Podívejte se, jestli dorazila platba',
  body: 'Objednávka {{vs}} za {{castka}} je po splatnosti a není označená jako zaplacená.',
};

/** Ids like the API's own: the model prefix and 32 hex characters. */
const INSERT_TEMPLATE = `INSERT INTO "EmailTemplates" ("id", "key", "enabled", "subject", "heading", "body", "createdAt", "updatedAt")
  VALUES ('eml' || md5(random()::text || clock_timestamp()::text), $key, true, $subject, $heading, $body, now(), now())
  ON CONFLICT ("key") DO NOTHING`;

export const paymentOverdueEmail: Migration = {
  name: '2026-12-29-payment-overdue-email',
  async up({ sequelize }) {
    await sequelize.query(INSERT_TEMPLATE, { bind: TEMPLATE });
  },
};
