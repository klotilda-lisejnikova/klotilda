import { awaitsTransfer, parseOrderHistory } from './workflow';
import type { OrderState } from './workflow';

/** Days a customer has to pay a bank transfer; the published terms promise the same. */
export const PAYMENT_DUE_DAYS = 7;
/** Days between telling the artist about an overdue order and cancelling it. */
export const CANCEL_NOTICE_DAYS = 3;
/**
 * Days a notice stays good once its cancelling is due. The check runs hourly, so an older one means
 * the order wasn't waiting then (marked paid by hand and back, say): the artist is told again.
 */
const NOTICE_GRACE_DAYS = 1;
const DAY_MS = 86_400_000;

/** The part of a stored order that decides how long it may stay unpaid. */
export type UnpaidOrder = Omit<OrderState, 'shippingKind'> & {
  createdAt: string | Date;
  history?: string | null;
};

const addDays = (from: string | Date, days: number) =>
  new Date(new Date(from).getTime() + days * DAY_MS);

/**
 * Whether the unpaid order's days run at all. Orders from before the history was written are left
 * to the artist: nothing says when they were last touched or whether they took stock down.
 */
const isTimed = (order: UnpaidOrder) =>
  awaitsTransfer(order) && parseOrderHistory(order).at(0)?.type === 'placed';

/**
 * When the order's next step comes: the notice to the artist `PAYMENT_DUE_DAYS` after the last
 * thing that happened to it (placed, given more time, …), then the cancelling
 * `CANCEL_NOTICE_DAYS` after that notice.
 */
function resolveNextStep(order: UnpaidOrder, now: Date): { step: 'notify' | 'cancel'; at: Date } {
  const last = parseOrderHistory(order).at(-1);
  if (last?.type !== 'payment-overdue') {
    return { step: 'notify', at: addDays(last?.at ?? order.createdAt, PAYMENT_DUE_DAYS) };
  }
  const at = addDays(last.at, CANCEL_NOTICE_DAYS);
  return addDays(at, NOTICE_GRACE_DAYS) < now
    ? { step: 'notify', at: now }
    : { step: 'cancel', at };
}

/** What is due with an unpaid order now: tell the artist, cancel it, or nothing yet. */
export function unpaidOrderStep(
  order: UnpaidOrder,
  now = new Date()
): 'notify' | 'cancel' | undefined {
  if (!isTimed(order)) return undefined;
  const { step, at } = resolveNextStep(order, now);
  return at <= now ? step : undefined;
}

/** The earliest moment the order is cancelled if it stays unpaid; none when its days don't run. */
export function unpaidOrderCancelsAt(order: UnpaidOrder, now = new Date()): Date | undefined {
  if (!isTimed(order)) return undefined;
  const { step, at } = resolveNextStep(order, now);
  if (step === 'cancel') return at;
  return addDays(at < now ? now : at, CANCEL_NOTICE_DAYS);
}
