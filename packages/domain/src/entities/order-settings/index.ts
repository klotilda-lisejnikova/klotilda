import { defineEntity } from '@eleansphere/entity-core';
import { orderSettingsFields } from './fields';

export const ORDER_SETTINGS_PATH = '/api/order-settings';

/**
 * How long unpaid orders and review links wait, and where the artist's notices go. One row, which
 * the admin edits; it is never created or deleted through the API.
 */
export const orderSettingsEntity = defineEntity({
  name: 'OrderSettings',
  prefix: 'ost',
  basePath: ORDER_SETTINGS_PATH,
  access: { read: 'auth', write: 'auth' },
  fields: orderSettingsFields,
  query: { sort: ['createdAt'], defaultSort: 'createdAt', defaultLimit: 1, maxLimit: 1 },
});

export type OrderSettings = InstanceType<typeof orderSettingsEntity.Dto>;

/** How long an unpaid order waits. */
export type OrderDeadlines = Pick<OrderSettings, 'paymentDueDays' | 'cancelNoticeDays'>;

/** Everything the row says, as the row or the defaults carry it. */
export type OrderRules = OrderDeadlines &
  Pick<OrderSettings, 'reviewLinkDays'> & { notificationEmail: string | null };

/** Used while the row is missing. */
export const DEFAULT_ORDER_RULES: OrderRules = {
  paymentDueDays: 7,
  cancelNoticeDays: 3,
  reviewLinkDays: 180,
  notificationEmail: null,
};
