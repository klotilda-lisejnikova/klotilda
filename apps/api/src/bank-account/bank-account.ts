import { bankAccountEntity } from '@klotilda/domain';
import type { ShopAccount } from '@klotilda/domain';
import type { Sequelize } from '@eleansphere/be-core';
import { findOnlyRow } from '../models-registry';
import type { ModelReader } from '../models-registry';

export type Transaction = Awaited<ReturnType<Sequelize['transaction']>>;

/** The row holding the account; none before the first change. */
export const findBankAccount = (registry: ModelReader, transaction?: Transaction) =>
  findOnlyRow(registry, bankAccountEntity.config.name, transaction);

/**
 * The account orders are paid to: the admin's, or `fallback` (the `BANK_ACCOUNT_*` variables)
 * until they set one. A row that can't be read fails the request: money never goes to an account
 * the admin has replaced.
 */
export async function resolveBankAccount(
  registry: ModelReader,
  fallback: ShopAccount,
  transaction?: Transaction
): Promise<ShopAccount> {
  const row = await findBankAccount(registry, transaction);
  if (!row) return fallback;
  return {
    iban: String(row.get('iban')),
    bic: (row.get('bic') as string | null) || null,
    display: String(row.get('display')),
  };
}
