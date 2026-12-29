import { HttpError, Op } from '@eleansphere/be-core';
import type { RateLimitConfig, Sequelize } from '@eleansphere/be-core';
import type { ModelClass } from '../models-registry';

/**
 * Orders naming one mailbox, from any client: each e-mails it, so this is what a stranger's inbox
 * can receive from the shop.
 */
export const CHECKOUT_RECIPIENT_RATE_LIMIT: RateLimitConfig = { windowMs: 60 * 60 * 1000, max: 5 };
const TOO_MANY_REQUESTS = 429;
const GMAIL_DOMAINS = ['gmail.com', 'googlemail.com'];

type Transaction = Awaited<ReturnType<Sequelize['transaction']>>;

/** The mailbox an address delivers to: `Jana+shop@x.cz` is `jana@x.cz`. */
function resolveMailbox(email: string): string {
  const [local = '', domain = ''] = email.toLowerCase().replace(/\.+$/, '').split('@');
  const [name = ''] = local.split('+');
  return GMAIL_DOMAINS.includes(domain)
    ? `${name.replaceAll('.', '')}@gmail.com`
    : `${name}@${domain}`;
}

/**
 * Refuses (429) an order for a mailbox that already has its share of placed orders in the window.
 * Only placed orders count, so a refused attempt, a stranger's included, costs the customer
 * nothing. Locked per mailbox until the order's transaction ends, so parallel orders count each
 * other.
 */
export async function assertMailboxWithinLimit(
  sequelize: Sequelize,
  Order: ModelClass,
  email: string,
  { windowMs, max }: RateLimitConfig,
  transaction: Transaction
): Promise<void> {
  const mailbox = resolveMailbox(email);
  await sequelize.query('SELECT pg_advisory_xact_lock(hashtext($key))', {
    bind: { key: `checkout:${mailbox}` },
    transaction,
  });
  const recent = await Order.findAll({
    attributes: ['customerEmail'],
    where: { createdAt: { [Op.gt]: new Date(Date.now() - windowMs) } },
    transaction,
  });
  const placed = recent.filter(
    (order) => resolveMailbox(String(order.get('customerEmail'))) === mailbox
  );
  if (placed.length >= max) {
    throw new HttpError(TOO_MANY_REQUESTS, 'Too many requests, try again later');
  }
}
