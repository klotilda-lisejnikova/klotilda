import { defineEntity } from '@eleansphere/entity-core';
import { orderSettingsFields } from './fields';

export const ORDER_SETTINGS_PATH = '/api/order-settings';

/**
 * How long unpaid orders wait. One row, which the admin edits; it is never created or deleted
 * through the API.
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

/** The days themselves, as the row or the defaults carry them. */
export type OrderDeadlines = Pick<OrderSettings, 'paymentDueDays' | 'cancelNoticeDays'>;

/** Used while the row is missing. */
export const DEFAULT_ORDER_DEADLINES: OrderDeadlines = { paymentDueDays: 7, cancelNoticeDays: 3 };
