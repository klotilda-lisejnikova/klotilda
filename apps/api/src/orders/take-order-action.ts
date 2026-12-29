import type { EmailService, Sequelize } from '@eleansphere/be-core';
import {
  applyAction,
  extendDueDate,
  isEmailTemplateKey,
  orderEntity,
  parseOrderHistory,
  parseOrderItems,
  shippingMethodEntity,
  trackingUrlFor,
} from '@klotilda/domain';
import type {
  Order,
  OrderAction,
  OrderActionRequest,
  OrderEvent,
  OrderItem,
  OrderState,
} from '@klotilda/domain';
import { lockProducts } from '../catalogue/lock-products';
import type { EmailContent } from '../emails/email-layout';
import { resolveEmailPhrases } from '../emails/email-phrases';
import { resolveEmailText } from '../emails/email-templates';
import { orderActionEmail } from '../emails/order-emails';
import type { ActionDetails, PlacedOrder } from '../emails/order-emails';
import { sendEmail } from '../emails/send-email';
import type { ModelClass, ModelReader } from '../models-registry';
import { resolveReviewInvitation } from '../reviews/review-invitation';
import { resolveSellerLine } from '../seller/seller';
import { resolveOrderRules } from './order-settings';

/** What taking an order a step further needs, for the admin's request and the hourly check. */
export interface OrderActionContext {
  registry: ModelReader;
  sequelize: Sequelize;
  emailService: EmailService | undefined;
  jwtSecret: string;
  siteUrl: string;
}

export type Transaction = Awaited<ReturnType<Sequelize['transaction']>>;
type OrderRow = InstanceType<ModelClass>;

/** A cancelled order's pieces go back on sale; products deleted since are skipped. */
async function restock(registry: ModelReader, items: OrderItem[], transaction: Transaction) {
  const where = { id: items.map((item) => item.productId) };
  const products = await lockProducts(registry, where, transaction);
  for (const product of products) {
    const returned = items
      .filter((item) => item.productId === product.get('id'))
      .reduce((sum, item) => sum + item.quantity, 0);
    await product.update(
      { stockCount: Number(product.get('stockCount')) + returned },
      { transaction }
    );
  }
}

/** The parcel's link from the order's shipping method, if it still exists and has one. */
async function findTrackingUrl(
  registry: ModelReader,
  shippingMethod: string,
  trackingNumber: string | undefined,
  transaction: Transaction
): Promise<string | null> {
  if (!trackingNumber) return null;
  const method = await registry
    .get(shippingMethodEntity.config.name)
    .findOne({ where: { code: shippingMethod }, transaction });
  return trackingUrlFor(method?.get('trackingUrl') as string | null, trackingNumber) ?? null;
}

/**
 * The customer's e-mail about the action, worded as the admin set it. A delivered order's e-mail
 * invites the customer to review it.
 */
async function findActionEmail(
  { registry, jwtSecret, siteUrl }: OrderActionContext,
  action: OrderAction,
  saved: Order,
  event: OrderEvent
): Promise<{ enabled: boolean; to: string; content: EmailContent } | undefined> {
  if (!isEmailTemplateKey(action)) return undefined;
  const placed: PlacedOrder = { ...saved, items: parseOrderItems(saved) };
  const { enabled, text } = await resolveEmailText(registry, action);
  const details: ActionDetails = {
    ...event,
    trackingUrl: saved.trackingUrl ?? undefined,
    ...(action === 'mark-delivered' &&
      (await resolveReviewInvitation(registry, { jwtSecret, siteUrl }, saved.id))),
  };
  const phrases = await resolveEmailPhrases(registry);
  const content = orderActionEmail(action, placed, details, text, phrases);
  return { enabled, to: saved.customerEmail, content };
}

/**
 * Moves an order's statuses or its due date, puts a cancelled order's pieces back in stock and
 * writes the step to its history. `row` is locked in `transaction`, and the caller has checked the
 * action fits it.
 */
export async function applyOrderAction(
  registry: ModelReader,
  row: OrderRow,
  action: OrderAction,
  request: OrderActionRequest,
  transaction: Transaction
): Promise<OrderEvent> {
  const stored = row.toJSON() as Order;
  const trackingNumber = request.trackingNumber?.trim() || undefined;
  const restocked = action === 'cancel' && request.restock !== false;
  if (restocked) await restock(registry, parseOrderItems(stored), transaction);

  const event: OrderEvent = {
    type: action,
    at: new Date().toISOString(),
    ...(trackingNumber && { trackingNumber }),
    ...(request.message?.trim() && { message: request.message.trim() }),
    ...(action === 'cancel' && { restocked }),
  };
  await row.update(
    {
      ...applyAction(stored as OrderState, action),
      ...(action === 'extend-payment' && {
        paymentDueAt: extendDueDate(
          stored,
          (await resolveOrderRules(registry, transaction)).paymentDueDays
        ),
      }),
      ...(action === 'ship' && {
        trackingNumber: trackingNumber ?? null,
        trackingUrl: await findTrackingUrl(
          registry,
          stored.shippingMethod,
          trackingNumber,
          transaction
        ),
      }),
      history: JSON.stringify([...parseOrderHistory(stored), event]),
    },
    { transaction }
  );
  return event;
}

/** Notes how the step's e-mail went on its history line, keeping lines written meanwhile. */
export async function noteEmailOutcome(
  { registry, sequelize }: Pick<OrderActionContext, 'registry' | 'sequelize'>,
  orderId: string,
  event: OrderEvent
): Promise<Order | undefined> {
  return sequelize.transaction(async (transaction) => {
    const row = await registry
      .get(orderEntity.config.name)
      .findByPk(orderId, { lock: transaction.LOCK.UPDATE, transaction });
    if (!row) return undefined;
    const history = parseOrderHistory(row.toJSON() as Order).map((line) =>
      line.type === event.type && line.at === event.at ? event : line
    );
    await row.update({ history: JSON.stringify(history) }, { transaction });
    return row.toJSON() as Order;
  });
}

/**
 * E-mails the customer about a step already saved, unless `notify` is off or the admin turned the
 * e-mail off, and notes how it went on the step's history line. Answers the order as it is then.
 */
export async function announceOrderAction(
  context: OrderActionContext,
  row: OrderRow,
  action: OrderAction,
  event: OrderEvent,
  notify: boolean
): Promise<Order> {
  const { registry, emailService, siteUrl } = context;
  const order = row.toJSON() as Order;
  const email = await findActionEmail(context, action, order, event);
  if (!email) return order;
  const outcome =
    notify && email.enabled
      ? await sendEmail(emailService, email.to, email.content, {
          siteUrl,
          sellerLine: await resolveSellerLine(registry),
        })
      : 'skipped';
  return (await noteEmailOutcome(context, order.id, { ...event, email: outcome })) ?? order;
}
