import {
  AWAITING_TRANSFER,
  holdsPieces,
  orderEntity,
  parseOrderHistory,
  parseOrderItems,
  unpaidOrderCancelsAt,
  unpaidOrderStep,
} from '@klotilda/domain';
import type { Order, OrderEvent } from '@klotilda/domain';
import { resolveEmailText } from '../emails/email-templates';
import { paymentOverdueEmail } from '../emails/order-emails';
import { sendEmail } from '../emails/send-email';
import type { ModelReader } from '../models-registry';
import { resolveSellerLine } from '../seller/seller';
import { resolveOrderDeadlines } from './order-settings';
import { announceOrderAction, applyOrderAction } from './take-order-action';
import type { OrderActionContext, Transaction } from './take-order-action';

export interface UnpaidOrdersContext extends OrderActionContext {
  /** Where the artist is told an order is about to be cancelled. */
  adminEmail: string | undefined;
  /** Called once when cancelled orders put pieces back in the shop. */
  onRestocked: () => Promise<void>;
}

/** Tells the customer why, in the cancelling e-mail and the order's history. */
const CANCEL_MESSAGE = 'Platba k nám do data splatnosti nedorazila.';

/**
 * Tells the artist the order will be cancelled and writes it to the history, which starts the days
 * to the cancelling. An e-mail that failed is not written, so the next check tries again.
 */
async function notifyArtist(
  context: UnpaidOrdersContext,
  order: Order,
  cancelNoticeDays: number,
  now: Date
): Promise<void> {
  const { registry, sequelize, emailService, adminEmail, siteUrl } = context;
  const event: OrderEvent = { type: 'payment-overdue', at: now.toISOString(), email: 'skipped' };
  const noticed = { ...order, history: JSON.stringify([...parseOrderHistory(order), event]) };
  const { enabled, text } = await resolveEmailText(registry, 'payment-overdue');
  if (adminEmail && enabled) {
    const content = paymentOverdueEmail(
      { ...order, items: parseOrderItems(order) },
      unpaidOrderCancelsAt(noticed, cancelNoticeDays, now) ?? now,
      text
    );
    const footer = { siteUrl, sellerLine: await resolveSellerLine(registry) };
    event.email = await sendEmail(emailService, adminEmail, content, footer);
  }
  if (event.email === 'failed') return;

  await sequelize.transaction(async (transaction) => {
    const row = await registry
      .get(orderEntity.config.name)
      .findByPk(order.id, { lock: transaction.LOCK.UPDATE, transaction });
    const current = row?.toJSON() as Order | undefined;
    // The admin may have acted on the order while the e-mail was going out.
    if (!row || !current || unpaidOrderStep(current, cancelNoticeDays, now) !== 'notify') return;
    const history = [...parseOrderHistory(current), event];
    await row.update({ history: JSON.stringify(history) }, { transaction });
  });
}

/** The cancelling of a locked order row, if it is still due. */
async function cancelIfStillDue(
  registry: ModelReader,
  orderId: string,
  cancelNoticeDays: number,
  now: Date,
  transaction: Transaction
) {
  const row = await registry
    .get(orderEntity.config.name)
    .findByPk(orderId, { lock: transaction.LOCK.UPDATE, transaction });
  const order = row?.toJSON() as Order | undefined;
  if (!row || !order || unpaidOrderStep(order, cancelNoticeDays, now) !== 'cancel')
    return undefined;
  const request = { message: CANCEL_MESSAGE, restock: holdsPieces(order) };
  const event = await applyOrderAction(registry, row, 'cancel', request, transaction);
  return { row, event };
}

/**
 * Cancels the order unless a payment was recorded meanwhile, then e-mails the customer. Answers
 * whether pieces went back in stock, whatever became of the e-mail.
 */
async function cancelUnpaid(
  context: UnpaidOrdersContext,
  orderId: string,
  cancelNoticeDays: number,
  now: Date
): Promise<boolean> {
  const cancelled = await context.sequelize.transaction((transaction) =>
    cancelIfStillDue(context.registry, orderId, cancelNoticeDays, now, transaction)
  );
  if (!cancelled) return false;
  const { row, event } = cancelled;
  try {
    await announceOrderAction(context, row, 'cancel', event, true);
  } catch (err) {
    console.error(`Announcing the cancelled order ${orderId} failed:`, err);
  }
  return event.restocked === true;
}

/**
 * Frees the pieces that unpaid bank transfers hold: tells the artist about each order past its due
 * date, and cancels the ones still unpaid some days after that (`unpaidOrderStep`). One order's
 * failure is logged and leaves the others alone.
 */
export async function releaseUnpaidOrders(
  context: UnpaidOrdersContext,
  now = new Date()
): Promise<void> {
  const { cancelNoticeDays } = await resolveOrderDeadlines(context.registry);
  const rows = await context.registry
    .get(orderEntity.config.name)
    .findAll({ where: { ...AWAITING_TRANSFER }, order: [['createdAt', 'ASC']] });
  let restocked = false;
  for (const row of rows) {
    const order = row.toJSON() as Order;
    try {
      const step = unpaidOrderStep(order, cancelNoticeDays, now);
      if (step === 'notify') await notifyArtist(context, order, cancelNoticeDays, now);
      if (step === 'cancel' && (await cancelUnpaid(context, order.id, cancelNoticeDays, now)))
        restocked = true;
    } catch (err) {
      console.error(`Checking the unpaid order ${order.id} failed:`, err);
    }
  }
  if (restocked) await context.onRestocked();
}

const CHECK_INTERVAL_MS = 60 * 60 * 1000;

/** Checks the unpaid orders now and then hourly, for as long as the process runs. */
export function scheduleUnpaidOrdersCheck(context: UnpaidOrdersContext): void {
  const check = async () => {
    try {
      await releaseUnpaidOrders(context);
    } catch (err) {
      console.error('Checking the unpaid orders failed:', err);
    }
    setTimeout(() => void check(), CHECK_INTERVAL_MS).unref();
  };
  void check();
}
