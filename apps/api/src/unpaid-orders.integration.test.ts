import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Order, OrderEvent } from '@klotilda/domain';
import { createModelReader } from './models-registry';
import { releaseUnpaidOrders } from './orders/release-unpaid-orders';
import type { UnpaidOrdersContext } from './orders/release-unpaid-orders';
import { ARTIST_EMAIL, bearer, startTestApp, testEnvironment } from './test-support/test-app';
import type { TestApp } from './test-support/test-app';

const CUSTOMER = {
  customerFirstName: 'Jana',
  customerLastName: 'Nováková',
  customerEmail: 'jana@example.cz',
  street: 'Dlouhá 1',
  city: 'Praha',
  zip: '11000',
  shippingMethod: 'osobni_odber',
  paymentMethod: 'prevod',
  termsAccepted: true,
};

const inDays = (count: number) => new Date(Date.now() + count * 86_400_000);

describe('Unpaid orders', () => {
  let app: TestApp;
  let token: string;
  const onRestocked = vi.fn(async () => undefined);

  beforeAll(async () => {
    app = await startTestApp();
    token = await app.signInAdmin();
  });

  afterAll(async () => {
    await app?.close();
  });

  // Every test starts without the orders of the one before.
  beforeEach(async () => {
    onRestocked.mockClear();
    await app.core.models.Order.destroy({ where: {} });
  });

  const check = (now: Date, changes: Partial<UnpaidOrdersContext> = {}) =>
    releaseUnpaidOrders(
      {
        registry: createModelReader(app.core.models),
        sequelize: app.core.sequelize,
        emailService: app.core.emailService,
        jwtSecret: testEnvironment.jwtSecret,
        siteUrl: testEnvironment.siteUrl,
        adminEmail: ARTIST_EMAIL,
        onRestocked,
        ...changes,
      },
      now
    );
  const asAdmin = () => ({ Authorization: bearer(token) });
  const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
  const placeOrder = async (body: object = {}) => {
    const product = await app
      .api()
      .post('/api/products')
      .set(asAdmin())
      .send({ name_cs: 'Váza', price: 700, stockCount: 1 });
    const placed = await app
      .api()
      .post('/api/checkout')
      .send({ ...CUSTOMER, items: [{ productId: product.body.id, quantity: 1 }], ...body });
    expect(placed.status).toBe(201);
    await settle();
    return { orderId: placed.body.orderId as string, productId: product.body.id as string };
  };
  const act = (orderId: string, action: string) =>
    app.api().post(`/api/orders/${orderId}/actions/${action}`).set(asAdmin()).send({});
  const patch = (orderId: string, changes: object) =>
    app.api().patch(`/api/orders/${orderId}`).set(asAdmin()).send(changes);
  const readOrder = async (orderId: string) => {
    const { body } = await app.api().get(`/api/orders/${orderId}`).set(asAdmin());
    return { ...(body as Order), events: JSON.parse(body.history) as OrderEvent[] };
  };
  const stockOf = async (productId: string) =>
    (await app.api().get(`/api/products/${productId}`).set(asAdmin())).body.stockCount as number;
  const emailsSince = (since: number, to: string) =>
    app.outbox.sent.slice(since).filter((email) => email.to === to);

  it('are announced to the artist once, then cancelled with the pieces back on sale', async () => {
    const { orderId, productId } = await placeOrder();
    const before = app.outbox.sent.length;

    await check(inDays(6));
    expect(app.outbox.sent).toHaveLength(before);

    await check(inDays(8));
    await check(inDays(9));
    const notices = emailsSince(before, ARTIST_EMAIL);
    expect(notices).toHaveLength(1);
    expect(notices[0].subject).toMatch(/se brzy zruší/);
    expect(notices[0].text).toContain('Prodloužit splatnost');
    expect(emailsSince(before, CUSTOMER.customerEmail)).toEqual([]);
    expect((await readOrder(orderId)).orderStatus).toBe('new');
    expect(await stockOf(productId)).toBe(0);
    expect(onRestocked).not.toHaveBeenCalled();

    await check(inDays(11.5));
    const cancelled = await readOrder(orderId);
    expect(cancelled).toMatchObject({ orderStatus: 'cancelled', paymentStatus: 'pending' });
    expect(cancelled.events.map(({ type, email }) => [type, email])).toEqual([
      ['placed', 'sent'],
      ['payment-overdue', 'sent'],
      ['cancel', 'sent'],
    ]);
    expect(await stockOf(productId)).toBe(1);
    expect(onRestocked).toHaveBeenCalledTimes(1);
    const [email] = emailsSince(before, CUSTOMER.customerEmail);
    expect(email.subject).toMatch(/byla zrušena/);
    expect(email.text).toContain('do data splatnosti nedorazila');
    expect(email.text).toContain('Pokud jste ji mezitím zaplatili');

    await check(inDays(30));
    expect(await stockOf(productId)).toBe(1);
  });

  it('are left alone when paid in time, or in cash at the pickup', async () => {
    const paid = await placeOrder();
    const cash = await placeOrder({ paymentMethod: 'hotove' });
    await check(inDays(8));
    await act(paid.orderId, 'mark-paid');
    await check(inDays(30));
    await check(inDays(60));
    expect((await readOrder(paid.orderId)).orderStatus).toBe('processing');
    const cashOrder = await readOrder(cash.orderId);
    expect(cashOrder.orderStatus).toBe('new');
    expect(cashOrder.events).toHaveLength(1);
    expect(await stockOf(cash.productId)).toBe(0);
  });

  it('get their days again when the artist gives more time, and no e-mail goes out', async () => {
    const { orderId } = await placeOrder();
    const before = app.outbox.sent.length;
    const extended = await act(orderId, 'extend-payment');
    expect(extended.body).toMatchObject({ orderStatus: 'new', paymentStatus: 'pending' });
    expect(app.outbox.sent).toHaveLength(before);
    expect((await readOrder(orderId)).events.at(-1)?.type).toBe('extend-payment');
    await act(orderId, 'mark-paid');
    const refused = await act(orderId, 'extend-payment');
    expect(refused.status).toBe(409);
    expect(JSON.stringify(refused.body)).toContain('Tohle teď s objednávkou udělat nejde.');
  });

  it('are not cancelled when paid while the check already runs', async () => {
    const { orderId, productId } = await placeOrder();
    await check(inDays(8));
    const orders = app.core.models.Order;
    // The list the check works from still says unpaid; the locked row says paid.
    const stale = await orders.findAll({ where: { id: orderId } });
    await act(orderId, 'mark-paid');
    const list = vi.spyOn(orders, 'findAll').mockResolvedValueOnce(stale);
    await check(inDays(11.5));
    expect(list).toHaveBeenCalled();
    list.mockRestore();
    expect(await readOrder(orderId)).toMatchObject({
      orderStatus: 'processing',
      paymentStatus: 'paid',
    });
    expect(await stockOf(productId)).toBe(0);
  });

  it('wait for the notice to go out: a failed one is tried again', async () => {
    const { orderId } = await placeOrder();
    const failing = { send: () => Promise.reject(new Error('down')) };
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await check(inDays(8), { emailService: failing as never });
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
    expect((await readOrder(orderId)).events).toHaveLength(1);
    await check(inDays(20));
    const order = await readOrder(orderId);
    expect(order.orderStatus).toBe('new');
    expect(order.events.at(-1)).toMatchObject({ type: 'payment-overdue', email: 'sent' });
  });

  it('are announced again when marked paid and unpaid by hand after the notice', async () => {
    const { orderId } = await placeOrder();
    await check(inDays(8));
    await patch(orderId, { paymentStatus: 'paid' });
    await check(inDays(20));
    await patch(orderId, { paymentStatus: 'pending' });
    const before = app.outbox.sent.length;
    await check(inDays(30));
    expect((await readOrder(orderId)).orderStatus).toBe('new');
    expect(emailsSince(before, ARTIST_EMAIL)).toHaveLength(1);
    await check(inDays(33.5));
    expect((await readOrder(orderId)).orderStatus).toBe('cancelled');
  });

  it("refresh the shop and keep the admin's steps even when the e-mail is slow or breaks", async () => {
    const { orderId } = await placeOrder();
    await check(inDays(8));
    const reopenWhileSending = {
      send: async () => {
        await patch(orderId, { orderStatus: 'new' });
        await act(orderId, 'mark-paid');
      },
    };
    await check(inDays(11.5), { emailService: reopenWhileSending as never });
    expect((await readOrder(orderId)).events.map(({ type }) => type)).toEqual([
      'placed',
      'payment-overdue',
      'cancel',
      'mark-paid',
    ]);
    expect(onRestocked).toHaveBeenCalledTimes(1);
  });

  it('wait as long as the admin set, a placed order keeping its due date', async () => {
    const { body } = await app.api().get('/api/order-settings').set(asAdmin());
    expect(body.data).toEqual([
      expect.objectContaining({ paymentDueDays: 7, cancelNoticeDays: 3 }),
    ]);
    const path = `/api/order-settings/${body.data[0].id}`;
    const save = (settings: object) => app.api().patch(path).set(asAdmin()).send(settings);
    const placedBefore = await placeOrder();

    expect((await app.api().get('/api/order-settings')).status).toBe(401);
    expect((await app.api().patch(path).send({ paymentDueDays: 1 })).status).toBe(401);
    expect((await app.api().delete(path).set(asAdmin())).status).toBe(403);
    const created = await app
      .api()
      .post('/api/order-settings')
      .set(asAdmin())
      .send({ paymentDueDays: 1, cancelNoticeDays: 1 });
    expect(created.status).toBe(403);
    for (const settings of [{ paymentDueDays: 0 }, { cancelNoticeDays: null }]) {
      const refused = await save(settings);
      expect(refused.status).toBe(400);
      expect(JSON.stringify(refused.body)).toContain(Object.keys(settings)[0]);
    }
    expect((await save({ paymentDueDays: 2, cancelNoticeDays: 5 })).status).toBe(200);

    const before = app.outbox.sent.length;
    const placedAfter = await placeOrder();
    const dueOn = inDays(2).toLocaleDateString('cs-CZ', { timeZone: 'Europe/Prague' });
    expect(emailsSince(before, CUSTOMER.customerEmail)[0].text).toContain(
      `Zaplaťte prosím do ${dueOn}.`
    );
    const types = async ({ orderId }: { orderId: string }) =>
      (await readOrder(orderId)).events.map(({ type }) => type);

    await check(inDays(2.5));
    expect(await types(placedAfter)).toEqual(['placed', 'payment-overdue']);
    expect(await types(placedBefore)).toEqual(['placed']);
    await check(inDays(7));
    expect(await types(placedAfter)).toEqual(['placed', 'payment-overdue']);
    await check(inDays(7.6));
    expect(await types(placedAfter)).toEqual(['placed', 'payment-overdue', 'cancel']);
    expect(await types(placedBefore)).toEqual(['placed', 'payment-overdue']);

    // Given more time, the order never gets less than it had: 7 days, though 2 are set now.
    const dueAt = async () => (await readOrder(placedBefore.orderId)).paymentDueAt;
    const promised = await dueAt();
    await act(placedBefore.orderId, 'extend-payment');
    expect(await dueAt()).toBe(promised);
    expect((await save({ paymentDueDays: 20 })).status).toBe(200);
    await act(placedBefore.orderId, 'extend-payment');
    expect(Math.abs(new Date((await dueAt())!).getTime() - inDays(20).getTime())).toBeLessThan(
      5000
    );

    const { body: preview } = await app
      .api()
      .post('/api/email-templates/all/preview')
      .set(asAdmin())
      .send({ key: 'order-received', subject: 'S', heading: 'H', body: '' });
    const previewDue = inDays(20).toLocaleDateString('cs-CZ', { timeZone: 'Europe/Prague' });
    expect(preview.text).toContain(`Zaplaťte prosím do ${previewDue}.`);
    expect((await save({ paymentDueDays: 7, cancelNoticeDays: 3 })).status).toBe(200);
  });

  it('do not add stock twice when cancelled once before and reopened by hand', async () => {
    const { orderId, productId } = await placeOrder();
    await act(orderId, 'cancel');
    expect(await stockOf(productId)).toBe(1);
    await patch(orderId, { orderStatus: 'new' });
    await check(inDays(8));
    await check(inDays(11.5));
    expect((await readOrder(orderId)).orderStatus).toBe('cancelled');
    expect(await stockOf(productId)).toBe(1);
  });
});
