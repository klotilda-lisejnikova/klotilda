import type { Fields } from '@eleansphere/entity-core';

const PAYMENT_DUE_DAYS_MAX = 60;
const CANCEL_NOTICE_DAYS_MAX = 30;

export const orderSettingsFields = {
  /**
   * Days a customer has to pay a bank transfer. The published terms name the same number; an order
   * keeps the due date it was placed with.
   */
  paymentDueDays: { type: 'INTEGER', required: true, min: 1, max: PAYMENT_DUE_DAYS_MAX },
  /** Days between telling the artist about an overdue order and cancelling it. */
  cancelNoticeDays: { type: 'INTEGER', required: true, min: 1, max: CANCEL_NOTICE_DAYS_MAX },
} as const satisfies Fields;
