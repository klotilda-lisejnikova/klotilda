import { describe, expect, it } from 'vitest';
import { holdsPieces, unpaidOrderCancelsAt, unpaidOrderStep } from '../../index';
import type { OrderEvent, UnpaidOrder } from '../../index';

const PLACED_AT = '2026-12-01T10:00:00.000Z';
const day = (count: number, offsetMs = 0) =>
  new Date(Date.parse(PLACED_AT) + count * 86_400_000 + offsetMs);

const order = (events: OrderEvent[] = [], changes: Partial<UnpaidOrder> = {}): UnpaidOrder => ({
  paymentStatus: 'pending',
  orderStatus: 'new',
  paymentKind: 'bank_transfer',
  createdAt: PLACED_AT,
  history: JSON.stringify([{ type: 'placed', at: PLACED_AT }, ...events]),
  ...changes,
});
const event = (type: OrderEvent['type'], at: Date): OrderEvent => ({ type, at: at.toISOString() });

describe('An unpaid order', () => {
  it('is noticed seven days after it was placed', () => {
    expect(unpaidOrderStep(order(), day(7, -1))).toBeUndefined();
    expect(unpaidOrderStep(order(), day(7))).toBe('notify');
    // However late the check runs, the notice comes first.
    expect(unpaidOrderStep(order(), day(60))).toBe('notify');
  });

  it('is cancelled three days after the notice', () => {
    const noticed = order([event('payment-overdue', day(8))]);
    expect(unpaidOrderStep(noticed, day(11, -1))).toBeUndefined();
    expect(unpaidOrderStep(noticed, day(11))).toBe('cancel');
  });

  it('starts its days again when given more time, or cancelled and reopened by hand', () => {
    for (const type of ['extend-payment', 'cancel'] as const) {
      const restarted = order([event('payment-overdue', day(7)), event(type, day(9))]);
      expect(unpaidOrderStep(restarted, day(16, -1))).toBeUndefined();
      expect(unpaidOrderStep(restarted, day(16))).toBe('notify');
    }
  });

  it('is noticed again when the last notice is long past', () => {
    const noticed = order([event('payment-overdue', day(7))]);
    expect(unpaidOrderStep(noticed, day(11))).toBe('cancel');
    expect(unpaidOrderStep(noticed, day(11, 1))).toBe('notify');
    expect(unpaidOrderCancelsAt(noticed, day(20))).toEqual(day(23));
  });

  it('from before the history was written is left to the artist', () => {
    const extended = JSON.stringify([event('extend-payment', day(1))]);
    for (const history of [null, extended]) {
      expect(unpaidOrderStep(order([], { history }), day(60))).toBeUndefined();
      expect(unpaidOrderCancelsAt(order([], { history }), day(60))).toBeUndefined();
    }
  });

  it('is left alone once paid, sent, cancelled or when paid in cash', () => {
    const settled: Partial<UnpaidOrder>[] = [
      { paymentStatus: 'paid' },
      { paymentStatus: 'refunded' },
      { orderStatus: 'shipped' },
      { orderStatus: 'ready' },
      { orderStatus: 'cancelled' },
      { paymentKind: 'cash' },
    ];
    const noticed = [event('payment-overdue', day(7))];
    for (const changes of settled) {
      expect(unpaidOrderStep(order(noticed, changes), day(60))).toBeUndefined();
      expect(unpaidOrderCancelsAt(order(noticed, changes))).toBeUndefined();
    }
    expect(unpaidOrderStep(order(noticed, { paymentStatus: 'failed' }), day(10))).toBe('cancel');
  });

  it('tells when it is cancelled, before the notice, late with it and after it', () => {
    expect(unpaidOrderCancelsAt(order(), day(1))).toEqual(day(10));
    expect(unpaidOrderCancelsAt(order(), day(8))).toEqual(day(11));
    const noticed = order([event('payment-overdue', day(9))]);
    expect(unpaidOrderCancelsAt(noticed, day(10))).toEqual(day(12));
  });

  it('holds its pieces until a cancelling put them back', () => {
    const cancelled = event('cancel', day(2));
    expect(holdsPieces(order())).toBe(true);
    expect(holdsPieces(order([{ ...cancelled, restocked: false }]))).toBe(true);
    expect(holdsPieces(order([{ ...cancelled, restocked: true }]))).toBe(false);
  });
});
