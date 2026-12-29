import type { Fields } from '@eleansphere/entity-core';
import { EMAIL_PHRASE_KEYS } from './keys';

const TEXT_MAX_LENGTH = 1000;

export const emailPhraseFields = {
  /** Which sentence the row words (`EMAIL_PHRASE_KEYS`); fixed, one row each. */
  key: { type: 'ENUM', values: EMAIL_PHRASE_KEYS, required: true, unique: true, readOnly: true },
  /** Plain text like an e-mail's body, with the placeholders of its e-mail. */
  text: { type: 'TEXT', required: true, maxLength: TEXT_MAX_LENGTH },
} as const satisfies Fields;
