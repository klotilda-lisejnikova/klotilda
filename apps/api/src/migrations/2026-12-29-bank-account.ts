import type { Migration } from '@eleansphere/be-core';

/**
 * The bank account orders are paid to gets a table. No row: the API's `BANK_ACCOUNT_*` variables
 * name the account until the admin sets one. Safe to run again, and on a schema `sync()` built.
 */
const CREATE_BANK_ACCOUNTS = `CREATE TABLE IF NOT EXISTS "BankAccounts" ("id" VARCHAR(255) NOT NULL, "iban" VARCHAR(255) NOT NULL, "bic" VARCHAR(255), "display" VARCHAR(255) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"))`;

export const bankAccount: Migration = {
  name: '2026-12-29-bank-account',
  async up({ sequelize }) {
    await sequelize.query(CREATE_BANK_ACCOUNTS);
  },
};
