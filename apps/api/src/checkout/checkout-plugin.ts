import { createRateLimiter, generateId, HttpError } from '@eleansphere/be-core';
import type { EmailService, ProjectPlugin, RateLimitConfig, Sequelize } from '@eleansphere/be-core';
import {
  addDays,
  CHECKOUT_PATH,
  DEFAULT_ORDER_STATUS,
  DEFAULT_PAYMENT_STATUS,
  orderEntity,
  TERMS_CHANGED,
} from '@klotilda/domain';
import type {
  CheckoutItem,
  CheckoutResponse,
  OrderEvent,
  OrderItem,
  PaymentStatus,
  ShopAccount,
} from '@klotilda/domain';
import { resolveBankAccount } from '../bank-account/bank-account';
import { lockProducts } from '../catalogue/lock-products';
import { resolveEmailPhrases } from '../emails/email-phrases';
import { resolveEmailText } from '../emails/email-templates';
import { resolveSellerLine } from '../seller/seller';
import { newOrderEmail, orderReceivedEmail } from '../emails/order-emails';
import type { PlacedOrder } from '../emails/order-emails';
import { sendEmail } from '../emails/send-email';
import { asyncHandler } from '../http/async-handler';
import { findCurrentVersion } from '../legal/legal-documents';
import type { ModelRegistry } from '../models-registry';
import { resolveArtistEmail, resolveOrderRules } from '../orders/order-settings';
import { noteEmailOutcome } from '../orders/take-order-action';
import { assertShopOpen } from '../shop/shop-state';
import { createQrPaymentDataUrl, createVariableSymbol } from './qr-payment';
import { resolveOfferedPayment } from '../payments/payment-methods';
import { resolveOfferedShipping } from '../shipping/shipping-methods';
import { resolveDeliveryAddress } from './delivery-address';
import { readCheckoutRequest } from './read-checkout-request';
import { assertMailboxWithinLimit } from './recipient-limit';

const CREATED = 201;
const BAD_REQUEST = 400;
const CONFLICT = 409;
const UNAVAILABLE = 503;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
/** Plenty for a customer retrying a form; a script placing orders to hold the stock hits it. */
export const CHECKOUT_RATE_LIMIT: RateLimitConfig = { windowMs: RATE_LIMIT_WINDOW_MS, max: 10 };

export interface CheckoutPluginOptions {
  registry: ModelRegistry;
  /** Where orders are paid to until the admin sets an account. */
  bankAccount: ShopAccount;
  /** Where new orders are announced unless the admin names an address (`ADMIN_EMAIL`). */
  adminEmail: string | undefined;
  /** Linked from the e-mails. */
  siteUrl: string;
  rateLimit: RateLimitConfig | 'off';
  recipientRateLimit: RateLimitConfig | 'off';
}

type Transaction = Awaited<ReturnType<Sequelize['transaction']>>;

/**
 * The ordered lines at today's prices, with each product's stock taken down. Runs inside the
 * order's transaction with the product rows locked, so two customers can't both buy the last
 * piece: the second waits, then sees it gone.
 */
async function reserveStock(
  registry: ModelRegistry,
  items: CheckoutItem[],
  transaction: Transaction
): Promise<OrderItem[]> {
  const where = { id: items.map((item) => item.productId), active: true };
  const products = await lockProducts(registry, where, transaction);
  const byId = new Map(products.map((product) => [String(product.get('id')), product]));

  return Promise.all(
    items.map(async ({ productId, quantity }) => {
      const product = byId.get(productId);
      if (!product) throw new HttpError(BAD_REQUEST, `Produkt ${productId} není v nabídce`);
      const name = String(product.get('name_cs'));
      const stock = Number(product.get('stockCount'));
      if (stock < quantity) throw new HttpError(CONFLICT, `Produkt "${name}" už není skladem`);
      await product.update({ stockCount: stock - quantity }, { transaction });
      return { productId, name, price: Number(product.get('price')), quantity };
    })
  );
}

/**
 * The terms version the order is placed under: the current one, which must be the one the shop
 * showed when it says which (412 otherwise, so the customer reads the new terms first). With it the
 * days to pay it promises, when its text took them from the settings.
 */
async function resolveAgreedTerms(
  registry: ModelRegistry,
  shown: string | undefined,
  transaction: Transaction
): Promise<{ termsVersion: string; promisedDueDays: number | null }> {
  const current = await findCurrentVersion(registry, 'terms', transaction);
  if (!current) throw new HttpError(UNAVAILABLE, 'No terms are published');
  const version = String(current.get('version'));
  if (shown !== undefined && shown !== version) {
    throw new HttpError(
      TERMS_CHANGED,
      'Obchodní podmínky se mezitím změnily. Přečtěte si prosím novou verzi.'
    );
  }
  return {
    termsVersion: version,
    promisedDueDays: current.get('paymentDueDays') as number | null,
  };
}

/**
 * The confirmation to the customer and the announcement to the artist, after the answer is sent.
 * How the customer's went is noted on the order's first history line.
 */
async function announceOrder(
  registry: ModelRegistry,
  sequelize: Sequelize,
  emailService: EmailService | undefined,
  {
    order,
    placedEvent,
    bankAccount,
    adminEmail,
    siteUrl,
  }: {
    order: PlacedOrder;
    placedEvent: OrderEvent;
    bankAccount: ShopAccount;
    adminEmail: string | undefined;
    siteUrl: string;
  }
): Promise<void> {
  const [artistEmail, phrases, received, announced, sellerLine] = await Promise.all([
    resolveArtistEmail(registry, adminEmail),
    resolveEmailPhrases(registry),
    resolveEmailText(registry, 'order-received'),
    resolveEmailText(registry, 'new-order'),
    resolveSellerLine(registry),
  ]);
  const footer = { siteUrl, sellerLine };
  const [email] = await Promise.all([
    sendEmail(
      emailService,
      order.customerEmail,
      orderReceivedEmail(order, bankAccount.display, received.text, phrases),
      footer
    ),
    artistEmail &&
      announced.enabled &&
      sendEmail(emailService, artistEmail, newOrderEmail(order, announced.text), footer),
  ]);
  await noteEmailOutcome({ registry, sequelize }, order.id, { ...placedEvent, email });
}

/** How the customer pays: the account and a QR code for a transfer, nothing more for cash. */
async function paymentAnswer(
  order: PlacedOrder,
  bankAccount: ShopAccount
): Promise<CheckoutResponse> {
  const placed = {
    orderId: order.id,
    variableSymbol: order.variableSymbol,
    amount: order.totalAmount,
  };
  if (order.paymentKind === 'cash') return { ...placed, paymentKind: 'cash' };
  return {
    ...placed,
    paymentKind: 'bank_transfer',
    bankAccount: bankAccount.display,
    qrCodeDataUrl: await createQrPaymentDataUrl(bankAccount, {
      amount: order.totalAmount,
      variableSymbol: order.variableSymbol,
      message: `Objednavka ${order.id}`,
    }),
  };
}

/**
 * `POST /api/checkout` — public. Places an order from the cart: prices come from the products
 * and the chosen active shipping and payment methods, never from the client; the stock is taken
 * down at once (a bank transfer the admin confirms later, matched by the variable symbol, or cash
 * at pickup). Answers how to pay, then e-mails the customer and the artist; a failed e-mail is
 * logged and noted in the order's history. A shop that isn't open answers `SHOP_CLOSED`.
 */
export function createCheckoutPlugin({
  registry,
  bankAccount: fallbackAccount,
  adminEmail,
  siteUrl,
  rateLimit,
  recipientRateLimit,
}: CheckoutPluginOptions): ProjectPlugin {
  return {
    registerRoutes(app, sequelize, _models, emailService) {
      const limits = rateLimit === 'off' ? [] : [createRateLimiter(rateLimit)];
      app.post(
        CHECKOUT_PATH,
        ...limits,
        asyncHandler(async (req, res) => {
          const {
            items,
            termsAccepted: _accepted,
            termsVersion: shownTerms,
            ...customer
          } = readCheckoutRequest(req.body);

          const placedEvent: OrderEvent = { type: 'placed', at: new Date().toISOString() };
          const { order, bankAccount } = await sequelize.transaction(async (transaction) => {
            if (recipientRateLimit !== 'off') {
              await assertMailboxWithinLimit(
                sequelize,
                registry.get(orderEntity.config.name),
                customer.customerEmail,
                recipientRateLimit,
                transaction
              );
            }
            await assertShopOpen(registry, transaction);
            const { termsVersion, promisedDueDays } = await resolveAgreedTerms(
              registry,
              shownTerms,
              transaction
            );
            const shipping = await resolveOfferedShipping(
              registry,
              customer.shippingMethod,
              transaction
            );
            const address = resolveDeliveryAddress(customer, shipping.shippingKind);
            const payment = await resolveOfferedPayment(
              registry,
              customer.paymentMethod,
              shipping.shippingKind,
              transaction
            );
            const orderItems = await reserveStock(registry, items, transaction);
            const { paymentDueDays } = await resolveOrderRules(registry, transaction);
            const itemsTotal = orderItems.reduce(
              (sum, item) => sum + item.price * item.quantity,
              0
            );
            const placed = {
              id: generateId(orderEntity.config.prefix),
              ...customer,
              ...address,
              ...shipping,
              ...payment,
              totalAmount: itemsTotal + shipping.shippingPrice + payment.paymentFee,
              variableSymbol: createVariableSymbol(),
              paymentStatus: DEFAULT_PAYMENT_STATUS as PaymentStatus,
              orderStatus: DEFAULT_ORDER_STATUS,
              termsVersion,
              paymentDueAt:
                payment.paymentKind === 'bank_transfer'
                  ? addDays(placedEvent.at, promisedDueDays ?? paymentDueDays)
                  : null,
            };
            await registry.get(orderEntity.config.name).create(
              {
                ...placed,
                items: JSON.stringify(orderItems),
                history: JSON.stringify([placedEvent]),
                termsAcceptedAt: placedEvent.at,
              },
              { transaction }
            );
            const order: PlacedOrder = { ...placed, items: orderItems };
            const bankAccount = await resolveBankAccount(registry, fallbackAccount, transaction);
            return { order, bankAccount };
          });

          res.status(CREATED).json(await paymentAnswer(order, bankAccount));
          announceOrder(registry, sequelize, emailService, {
            order,
            placedEvent,
            bankAccount,
            adminEmail,
            siteUrl,
          }).catch((err: unknown) => console.error(`Announcing order ${order.id} failed:`, err));
        })
      );
    },
  };
}
