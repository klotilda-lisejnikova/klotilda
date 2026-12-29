import { defineEntity } from '@eleansphere/entity-core';
import type { EmailTemplateKey } from '../email-template/keys';
import { emailPhraseFields } from './fields';
import { EMAIL_PHRASE_KEYS } from './keys';
import type { EmailPhraseKey } from './keys';

export * from './keys';

export const EMAIL_PHRASES_PATH = '/api/email-phrases';

/**
 * The wording of the sentences the API adds to the e-mails, one row per `EMAIL_PHRASE_KEYS`. The
 * admin edits them; rows are never created or deleted through the API.
 */
export const emailPhraseEntity = defineEntity({
  name: 'EmailPhrase',
  prefix: 'eph',
  basePath: EMAIL_PHRASES_PATH,
  access: { read: 'auth', write: 'auth' },
  fields: emailPhraseFields,
  query: { sort: ['createdAt'], defaultSort: 'createdAt', defaultLimit: 50, maxLimit: 50 },
});

export type EmailPhrase = InstanceType<typeof emailPhraseEntity.Dto>;

/** Every sentence's text. */
export type EmailPhrases = Record<EmailPhraseKey, string>;

/** The defaults, which "Obnovit výchozí text" restores. */
export const DEFAULT_EMAIL_PHRASES: EmailPhrases = {
  'order-received.transfer': 'Jakmile na účet dorazí platba, pustíme se do přípravy.',
  'order-received.cash': 'Pustíme se do přípravy. Zaplatíte ji hotově při převzetí.',
  'order-received.pickup': 'Až bude objednávka připravená, ozveme se, kde a kdy si ji vyzvednete.',
  'mark-paid.delivery': 'Teď ji balíme a ozveme se, až bude na cestě.',
  'mark-paid.pickup': 'Až bude připravená k vyzvednutí, dáme vám vědět.',
  'ready-for-pickup.arrange':
    'Odpovězte prosím na tento e-mail a domluvíme se, kde a kdy si ji vyzvednete.',
  'cancel.overdue': 'Platba k nám do data splatnosti nedorazila.',
  'cancel.refund-transfer':
    'Zaplacenou částku {{castka}} vám vrátíme na účet, ze kterého platba přišla.',
  'cancel.refund-cash': 'Zaplacenou částku {{castka}} vám vrátíme, ozveme se, jak vám ji předáme.',
  'cancel.unpaid':
    'Pokud jste ji mezitím zaplatili, peníze vám vrátíme na účet, ze kterého platba přišla.',
  'mark-refunded.transfer':
    'Peníze jsme poslali na účet, ze kterého platba přišla; obvykle je tam uvidíte do dvou pracovních dnů.',
};

/** The sentences that belong to one e-mail. */
export const emailPhraseKeysOf = (template: EmailTemplateKey): EmailPhraseKey[] =>
  EMAIL_PHRASE_KEYS.filter((key) => key.startsWith(`${template}.`));
