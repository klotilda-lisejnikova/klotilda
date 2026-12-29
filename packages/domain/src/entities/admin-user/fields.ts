import type { Fields } from '@eleansphere/entity-core';

/** A passphrase's length: the admin sees every customer's details. */
const PASSWORD_MIN_LENGTH = 12;

export const adminUserFields = {
  email: { type: 'STRING', required: true, unique: true, format: 'email' },
  password: {
    type: 'STRING',
    required: true,
    writeOnly: true,
    hash: 'bcrypt',
    minLength: PASSWORD_MIN_LENGTH,
  },
} as const satisfies Fields;
