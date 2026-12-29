import { defineEntity } from '@eleansphere/entity-core';
import { shopStateFields } from './fields';
import type { ShopMode } from './modes';

export * from './modes';

export const SHOP_STATE_PATH = '/api/shop-state';
/** The checkout's status when the shop is paused or hidden: nothing was ordered. */
export const SHOP_CLOSED = 423;

/**
 * Whether the shop is open. One row, which anyone reads and the admin edits; it is never created
 * or deleted through the API.
 */
export const shopStateEntity = defineEntity({
  name: 'ShopState',
  prefix: 'sst',
  basePath: SHOP_STATE_PATH,
  access: { read: 'public', write: 'auth' },
  fields: shopStateFields,
  query: { sort: ['createdAt'], defaultSort: 'createdAt', defaultLimit: 1, maxLimit: 1 },
});

export type ShopState = InstanceType<typeof shopStateEntity.Dto>;

/** Used while the row is missing: a shop never opens by itself. */
export const DEFAULT_SHOP_MODE: ShopMode = 'hidden';

/** What the admin tells a paused shop's visitors in `locale`; empty when they wrote nothing. */
export function shopMessageFor(
  state: Pick<ShopState, 'message_cs' | 'message_en'>,
  locale: string
): string {
  const english = locale === 'en' ? state.message_en?.trim() : '';
  return english || (state.message_cs?.trim() ?? '');
}
