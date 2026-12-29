import { HttpError } from '@eleansphere/be-core';
import type { Sequelize } from '@eleansphere/be-core';
import { DEFAULT_SHOP_MODE, SHOP_CLOSED, shopStateEntity } from '@klotilda/domain';
import type { ShopMode } from '@klotilda/domain';
import { findOnlyRow } from '../models-registry';
import type { ModelReader } from '../models-registry';

type Transaction = Awaited<ReturnType<Sequelize['transaction']>>;

/** The row the admin edits, held until the transaction ends: a pause waits for the order. */
async function resolveShopMode(registry: ModelReader, transaction: Transaction): Promise<ShopMode> {
  const row = await findOnlyRow(registry, shopStateEntity.config.name, transaction, {
    share: true,
  });
  return (row?.get('mode') as ShopMode | undefined) ?? DEFAULT_SHOP_MODE;
}

/** Refuses (`SHOP_CLOSED`) an order placed while the shop is paused or hidden, from a page still open. */
export async function assertShopOpen(
  registry: ModelReader,
  transaction: Transaction
): Promise<void> {
  if ((await resolveShopMode(registry, transaction)) !== 'open') {
    throw new HttpError(SHOP_CLOSED, 'E-shop teď objednávky nepřijímá.');
  }
}
