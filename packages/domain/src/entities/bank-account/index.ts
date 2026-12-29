import { defineEntity } from '@eleansphere/entity-core';
import type { EmailOutcome } from '../order';
import { bankAccountFields } from './fields';

export * from './account-number';

export const BANK_ACCOUNT_PATH = '/api/bank-account';

/** The account orders are paid to. */
export interface ShopAccount {
  iban: string;
  bic: string | null;
  display: string;
}

/** `PUT BANK_ACCOUNT_PATH`: a Czech account number or an IBAN, and the signed-in admin's password. */
export interface BankAccountChange {
  account: string;
  bic?: string | null;
  password: string;
}

/** The account from now on, and whether the e-mail about the change went out. */
export interface BankAccountChanged {
  account: ShopAccount;
  notice: EmailOutcome;
}

/**
 * The bank account orders are paid to: one row, or none while the API's own variables name it. No
 * CRUD routes: it changes only through `src/bank-account/` in the API, which asks for the password.
 */
export const bankAccountEntity = defineEntity({
  name: 'BankAccount',
  prefix: 'bac',
  basePath: BANK_ACCOUNT_PATH,
  access: { read: 'auth', write: 'auth' },
  fields: bankAccountFields,
  extend: (Base) =>
    class extends Base {
      /** The account in use (signed in). */
      current() {
        return this.get<ShopAccount>(BANK_ACCOUNT_PATH);
      }

      /** Changes it (signed in); a 403 when the password isn't the admin's. */
      change(request: BankAccountChange) {
        return this.put<BankAccountChanged>(BANK_ACCOUNT_PATH, request);
      }
    },
});

export type BankAccount = InstanceType<typeof bankAccountEntity.Dto>;
