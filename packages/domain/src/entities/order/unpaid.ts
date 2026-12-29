import { awaitsTransfer, parseOrderHistory } from './workflow';
import type { OrderState } from './workflow';

/**
 * Days a notice stays good once its cancelling is due. The check runs hourly, so an older one means
 * the order wasn't waiting then (marked paid by hand and back, say): the artist is told again.
 */
const NOTICE_GRACE_DAYS = 1;
const DAY_MS = 86_400_000;

/** The part of a stored order that decides how long it may stay unpaid. */
export type UnpaidOrder = Omit<OrderState, 'shippingKind'> & {
  history?: string | null;
};

export function addDays(from: string | Date, days: number): Date {
  return new Date(new Date(from).getTime() + days * DAY_MS);
}

/** The due date of an order still waiting for its transfer; one without it is left to the artist. */
const waitsUntil = (order: UnpaidOrder): Date | undefined =>
  awaitsTransfer(order) && order.paymentDueAt ? new Date(order.paymentDueAt) : undefined;

/** The due date after more time is given: the whole time again from now, never sooner than it was. */
export function extendDueDate(order: UnpaidOrder, dueDays: number, now = new Date()): Date {
  const extended = addDays(now, dueDays);
  const current = waitsUntil(order);
  return current && current > extended ? current : extended;
}

/** Whether the order waits for a transfer that should have come already. */
export function isPaymentOverdue(order: UnpaidOrder, now = new Date()): boolean {
  const dueAt = waitsUntil(order);
  return dueAt !== undefined && dueAt <= now;
}

/**
 * When the order's next step comes: the notice to the artist once the payment is overdue, then the
 * cancelling `cancelNoticeDays` after that notice. Anything that happens to the order after the
 * notice (more time given, cancelled and reopened by hand) calls for a new one.
 */
function resolveNextStep(
  order: UnpaidOrder,
  dueAt: Date,
  cancelNoticeDays: number,
  now: Date
): { step: 'notify' | 'cancel'; at: Date } {
  const last = parseOrderHistory(order).at(-1);
  if (last?.type !== 'payment-overdue') return { step: 'notify', at: dueAt };
  const at = addDays(last.at, cancelNoticeDays);
  return addDays(at, NOTICE_GRACE_DAYS) < now
    ? { step: 'notify', at: now }
    : { step: 'cancel', at };
}

/** What is due with an unpaid order now: tell the artist, cancel it, or nothing yet. */
export function unpaidOrderStep(
  order: UnpaidOrder,
  cancelNoticeDays: number,
  now = new Date()
): 'notify' | 'cancel' | undefined {
  const dueAt = waitsUntil(order);
  if (!dueAt) return undefined;
  const { step, at } = resolveNextStep(order, dueAt, cancelNoticeDays, now);
  return at <= now ? step : undefined;
}

/** The earliest moment the order is cancelled if it stays unpaid; none when nothing cancels it. */
export function unpaidOrderCancelsAt(
  order: UnpaidOrder,
  cancelNoticeDays: number,
  now = new Date()
): Date | undefined {
  const dueAt = waitsUntil(order);
  if (!dueAt) return undefined;
  const { step, at } = resolveNextStep(order, dueAt, cancelNoticeDays, now);
  if (step === 'cancel') return at;
  return addDays(at < now ? now : at, cancelNoticeDays);
}
