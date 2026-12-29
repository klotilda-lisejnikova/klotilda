import { describe, expect, it } from 'vitest';
import {
  isPaymentOverdue,
  ORDER_STATUSES,
  PAYMENT_KINDS,
  PAYMENT_STATUSES,
} from '@klotilda/domain';
import { ORDER_STAGES } from './order-stages';

const AWAITING = ORDER_STAGES.find((stage) => stage.value === 'awaiting-payment')!;
const DUE_AT = '2026-10-31T12:00:00Z';

describe('The orders awaiting payment', () => {
  it('are exactly the ones flagged once past their due date', () => {
    for (const paymentStatus of PAYMENT_STATUSES) {
      for (const orderStatus of ORDER_STATUSES) {
        for (const paymentKind of PAYMENT_KINDS) {
          const order = { paymentStatus, orderStatus, paymentKind, paymentDueAt: DUE_AT };
          const listed =
            AWAITING.filter.paymentStatus!.includes(paymentStatus) &&
            AWAITING.filter.orderStatus!.includes(orderStatus) &&
            AWAITING.filter.paymentKind!.includes(paymentKind);
          expect(isPaymentOverdue(order, new Date(DUE_AT))).toBe(listed);
        }
      }
    }
  });
});
