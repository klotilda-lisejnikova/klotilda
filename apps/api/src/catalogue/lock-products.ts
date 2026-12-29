import type { Sequelize, WhereOptions } from '@eleansphere/be-core';
import { productEntity } from '@klotilda/domain';
import type { ModelReader } from '../models-registry';

/**
 * The matching products' rows, locked until the transaction ends. Whoever locks several products
 * takes them through here, in id order, so orders and cancellations of the same pieces wait for
 * each other instead of deadlocking. `NO KEY UPDATE` leaves foreign-key checks on the rows (a
 * category being deleted looks them up) free meanwhile.
 */
export function lockProducts(
  registry: ModelReader,
  where: WhereOptions,
  transaction: Awaited<ReturnType<Sequelize['transaction']>>
) {
  return registry.get(productEntity.config.name).findAll({
    where,
    order: [['id', 'ASC']],
    lock: transaction.LOCK.NO_KEY_UPDATE,
    transaction,
  });
}
