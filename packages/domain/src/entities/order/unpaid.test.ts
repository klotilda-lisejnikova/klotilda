import { describe, expect, it } from 'vitest';
import {
  extendDueDate,
  holdsPieces,
  isPaymentOverdue,
  unpaidOrderCancelsAt,
  unpaidOrderStep,
} from '../../index';
import type { OrderEvent, UnpaidOrder } from '../../index';

const DUE_AT = '2026-12-08T10:00:00.000Z';
const NOTICE_DAYS = 3;
/** Days from the due date. */
const day = (count: number, offsetMs = 0) =>
  new Date(Date.parse(DUE_AT) + count * 86_400_000 + offsetMs);

const event = (type: OrderEvent['type'], at: Date): OrderEvent => ({ type, at: at.toISOString() });
const order = (events: OrderEvent[] = [], changes: Partial<UnpaidOrder> = {}): UnpaidOrder => ({
  paymentStatus: 'pending',
  orderStatus: 'new',
  paymentKind: 'bank_transfer',
  paymentDueAt: DUE_AT,
  history: JSON.stringify([event('placed', day(-7)), ...events]),
  ...changes,
});
const step = (unpaid: UnpaidOrder, now: Date, noticeDays = NOTICE_DAYS) =>
  unpaidOrderStep(unpaid, noticeDays, now);
const cancelsAt = (unpaid: UnpaidOrder, now: Date) =>
  unpaidOrderCancelsAt(unpaid, NOTICE_DAYS, now);

describe('An unpaid order', () => {
  it('is overdue and noticed from its due date on', () => {
    expect(step(order(), day(0, -1))).toBeUndefined();
    expect(isPaymentOverdue(order(), day(0, -1))).toBe(false);
    expect(step(order(), day(0))).toBe('notify');
    expect(isPaymentOverdue(order(), day(0))).toBe(true);
    // However late the check runs, the notice comes first.
    expect(step(order(), day(60))).toBe('notify');
  });

  it('is cancelled the set number of days after the notice', () => {
    const noticed = order([event('payment-overdue', day(1))]);
    expect(step(noticed, day(4, -1))).toBeUndefined();
    expect(step(noticed, day(4))).toBe('cancel');
    expect(step(noticed, day(4), 10)).toBeUndefined();
    expect(step(noticed, day(11), 10)).toBe('cancel');
  });

  it('is noticed anew when given more time, or cancelled and reopened by hand', () => {
    const notice = event('payment-overdue', day(0));
    const extended = order([notice, event('extend-payment', day(2))], { paymentDueAt: day(9) });
    expect(step(extended, day(9, -1))).toBeUndefined();
    expect(step(extended, day(9))).toBe('notify');
    expect(step(order([notice, event('cancel', day(3))]), day(3, 1))).toBe('notify');
  });

  it('given more time gets the whole time from now, never less than it had', () => {
    expect(extendDueDate(order(), 7, day(2))).toEqual(day(9));
    expect(extendDueDate(order(), 7, day(-20))).toEqual(day(0));
  });

  it('is noticed again when the last notice is long past', () => {
    const noticed = order([event('payment-overdue', day(0))]);
    expect(step(noticed, day(4))).toBe('cancel');
    expect(step(noticed, day(4, 1))).toBe('notify');
    expect(cancelsAt(noticed, day(20))).toEqual(day(23));
  });

  it('is left alone without a due date, once paid, sent, cancelled or when paid in cash', () => {
    const settled: Partial<UnpaidOrder>[] = [
      { paymentDueAt: null },
      { paymentStatus: 'paid' },
      { paymentStatus: 'refunded' },
      { orderStatus: 'shipped' },
      { orderStatus: 'ready' },
      { orderStatus: 'cancelled' },
      { paymentKind: 'cash' },
    ];
    const noticed = [event('payment-overdue', day(0))];
    for (const changes of settled) {
      expect(step(order(noticed, changes), day(3))).toBeUndefined();
      expect(cancelsAt(order(noticed, changes), day(3))).toBeUndefined();
      expect(isPaymentOverdue(order(noticed, changes), day(3))).toBe(false);
    }
    expect(step(order(noticed, { paymentStatus: 'failed' }), day(3))).toBe('cancel');
  });

  it('tells when it is cancelled, before the notice, late with it and after it', () => {
    expect(cancelsAt(order(), day(-6))).toEqual(day(3));
    expect(cancelsAt(order(), day(1))).toEqual(day(4));
    expect(cancelsAt(order([event('payment-overdue', day(2))]), day(3))).toEqual(day(5));
  });

  it('holds its pieces until a cancelling put them back', () => {
    const cancelled = event('cancel', day(2));
    expect(holdsPieces(order())).toBe(true);
    expect(holdsPieces(order([{ ...cancelled, restocked: false }]))).toBe(true);
    expect(holdsPieces(order([{ ...cancelled, restocked: true }]))).toBe(false);
  });
});
