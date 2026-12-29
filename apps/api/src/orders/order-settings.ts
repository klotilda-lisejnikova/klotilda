import { DEFAULT_ORDER_DEADLINES, orderSettingsEntity } from '@klotilda/domain';
import type { OrderDeadlines } from '@klotilda/domain';
import type { ModelReader } from '../models-registry';
import type { Transaction } from './take-order-action';

/**
 * How long unpaid orders wait, from the `OrderSettings` row the admin edits (the first, should
 * there be more); the domain's defaults when the row is missing.
 */
export async function resolveOrderDeadlines(
  registry: ModelReader,
  transaction?: Transaction
): Promise<OrderDeadlines> {
  const row = await registry.get(orderSettingsEntity.config.name).findOne({
    order: [
      ['createdAt', 'ASC'],
      ['id', 'ASC'],
    ],
    transaction,
  });
  if (!row) return DEFAULT_ORDER_DEADLINES;
  return {
    paymentDueDays: Number(row.get('paymentDueDays')),
    cancelNoticeDays: Number(row.get('cancelNoticeDays')),
  };
}
