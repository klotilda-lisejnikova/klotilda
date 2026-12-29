import type { Fields } from '@eleansphere/entity-core';

const PAYMENT_DUE_DAYS_MAX = 60;
const CANCEL_NOTICE_DAYS_MAX = 30;
const REVIEW_LINK_DAYS_MAX = 365;
const EMAIL_MAX_LENGTH = 254;

export const orderSettingsFields = {
  /**
   * Days a customer has to pay a bank transfer. The published terms name the same number; an order
   * keeps the due date it was placed with.
   */
  paymentDueDays: { type: 'INTEGER', required: true, min: 1, max: PAYMENT_DUE_DAYS_MAX },
  /** Days between telling the artist about an overdue order and cancelling it. */
  cancelNoticeDays: { type: 'INTEGER', required: true, min: 1, max: CANCEL_NOTICE_DAYS_MAX },
  /** Days a customer has to write a review through the link from the e-mail. */
  reviewLinkDays: { type: 'INTEGER', required: true, min: 1, max: REVIEW_LINK_DAYS_MAX },
  /** Where the artist's notices go (a new order or review); empty: the API's `ADMIN_EMAIL`. */
  notificationEmail: { type: 'STRING', format: 'email', maxLength: EMAIL_MAX_LENGTH },
} as const satisfies Fields;
