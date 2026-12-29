import type { Migration } from '@eleansphere/be-core';

/**
 * The sentences the API adds to the e-mails become rows the admin words, starting from what the
 * e-mails said. Safe to run again (an edited row is left alone), and on a schema `sync()` built.
 * Frozen: it uses nothing from the domain, whose defaults may change later.
 */
const CREATE_EMAIL_PHRASES = `CREATE TABLE IF NOT EXISTS "EmailPhrases" ("id" VARCHAR(255) NOT NULL, "key" VARCHAR(255) NOT NULL UNIQUE, "text" TEXT NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"))`;

const FIRST_PHRASES = [
  {
    key: 'order-received.transfer',
    text: 'Jakmile na účet dorazí platba, pustíme se do přípravy.',
  },
  {
    key: 'order-received.cash',
    text: 'Pustíme se do přípravy. Zaplatíte ji hotově při převzetí.',
  },
  {
    key: 'order-received.pickup',
    text: 'Až bude objednávka připravená, ozveme se, kde a kdy si ji vyzvednete.',
  },
  { key: 'mark-paid.delivery', text: 'Teď ji balíme a ozveme se, až bude na cestě.' },
  { key: 'mark-paid.pickup', text: 'Až bude připravená k vyzvednutí, dáme vám vědět.' },
  {
    key: 'ready-for-pickup.arrange',
    text: 'Odpovězte prosím na tento e-mail a domluvíme se, kde a kdy si ji vyzvednete.',
  },
  { key: 'cancel.overdue', text: 'Platba k nám do data splatnosti nedorazila.' },
  {
    key: 'cancel.refund-transfer',
    text: 'Zaplacenou částku {{castka}} vám vrátíme na účet, ze kterého platba přišla.',
  },
  {
    key: 'cancel.refund-cash',
    text: 'Zaplacenou částku {{castka}} vám vrátíme, ozveme se, jak vám ji předáme.',
  },
  {
    key: 'cancel.unpaid',
    text: 'Pokud jste ji mezitím zaplatili, peníze vám vrátíme na účet, ze kterého platba přišla.',
  },
  {
    key: 'mark-refunded.transfer',
    text: 'Peníze jsme poslali na účet, ze kterého platba přišla; obvykle je tam uvidíte do dvou pracovních dnů.',
  },
];

/** Ids like the API's own: the model prefix and 32 hex characters. */
const INSERT_PHRASE = `INSERT INTO "EmailPhrases" ("id", "key", "text", "createdAt", "updatedAt")
  VALUES ('eph' || md5(random()::text || clock_timestamp()::text), $key, $text, now(), now())
  ON CONFLICT ("key") DO NOTHING`;

export const emailPhrases: Migration = {
  name: '2026-12-29-email-phrases',
  async up({ sequelize }) {
    await sequelize.query(CREATE_EMAIL_PHRASES);
    for (const phrase of FIRST_PHRASES) {
      await sequelize.query(INSERT_PHRASE, { bind: phrase });
    }
  },
};
