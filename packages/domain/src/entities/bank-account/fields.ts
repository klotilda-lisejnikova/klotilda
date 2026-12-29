import type { Fields } from '@eleansphere/entity-core';

const IBAN_MAX_LENGTH = 34;
const DISPLAY_MAX_LENGTH = 50;
const PASSWORD_MAX_LENGTH = 200;
/** Eight characters, or eleven with the branch (`isBic`). */
const BIC_MAX_LENGTH = 11;
/** As typed, spaces included; `isBic` checks what remains without them. */
const TYPED_BIC_MAX_LENGTH = 20;

export const bankAccountFields = {
  iban: { type: 'STRING', required: true, maxLength: IBAN_MAX_LENGTH },
  bic: { type: 'STRING', maxLength: BIC_MAX_LENGTH },
  /** How customers read the account, `19-2000145399/0800`. */
  display: { type: 'STRING', required: true, maxLength: DISPLAY_MAX_LENGTH },
} as const satisfies Fields;

/** What the admin sends to change it (`BankAccountChange`). */
export const bankAccountChangeFields = {
  /** Read by `parseAccountNumber`. */
  account: { type: 'STRING', required: true, maxLength: DISPLAY_MAX_LENGTH },
  bic: { type: 'STRING', maxLength: TYPED_BIC_MAX_LENGTH },
  password: { type: 'STRING', required: true, maxLength: PASSWORD_MAX_LENGTH, writeOnly: true },
} as const satisfies Fields;
