import { DEFAULT_ORDER_RULES, orderSettingsEntity } from '@klotilda/domain';
import type { OrderRules } from '@klotilda/domain';
import { findOnlyRow } from '../models-registry';
import type { ModelReader } from '../models-registry';
import type { Transaction } from './take-order-action';

/**
 * How long unpaid orders and review links wait and where the notices go, from the `OrderSettings`
 * row the admin edits; the domain's defaults when the row is missing.
 */
export async function resolveOrderRules(
  registry: ModelReader,
  transaction?: Transaction
): Promise<OrderRules> {
  const row = await findOnlyRow(registry, orderSettingsEntity.config.name, transaction);
  if (!row) return DEFAULT_ORDER_RULES;
  return {
    paymentDueDays: Number(row.get('paymentDueDays')),
    cancelNoticeDays: Number(row.get('cancelNoticeDays')),
    reviewLinkDays: Number(row.get('reviewLinkDays')),
    notificationEmail: (row.get('notificationEmail') as string | null) || null,
  };
}

/**
 * Where the artist is told about orders and reviews: the admin's address, else `fallback`
 * (`ADMIN_EMAIL`), also when the row can't be read. Without either, nobody is told.
 */
export async function resolveArtistEmail(
  registry: ModelReader,
  fallback: string | undefined
): Promise<string | undefined> {
  const { notificationEmail } = await resolveOrderRules(registry).catch((err: unknown) => {
    console.error('Reading the order settings failed, writing to ADMIN_EMAIL:', err);
    return DEFAULT_ORDER_RULES;
  });
  return notificationEmail ?? fallback;
}
