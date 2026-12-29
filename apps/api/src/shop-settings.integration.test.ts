import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  DEFAULT_EMAIL_PHRASES,
  EMAIL_PHRASE_KEYS,
  EMAIL_TEMPLATES,
  SHOP_CLOSED,
} from '@klotilda/domain';
import type { EmailPhraseKey } from '@klotilda/domain';
import {
  ARTIST_EMAIL,
  bearer,
  PNG_SIGNATURE,
  startTestApp,
  testEnvironment,
} from './test-support/test-app';
import type { TestApp } from './test-support/test-app';
import { releaseUnpaidOrders } from './orders/release-unpaid-orders';
import { resolveEmailPhrases } from './emails/email-phrases';
import { createModelReader } from './models-registry';

const CUSTOMER = {
  customerFirstName: 'Jana',
  customerLastName: 'Nováková',
  customerEmail: 'jana@example.cz',
  street: 'Dlouhá 1',
  city: 'Praha',
  zip: '11000',
  shippingMethod: 'zasilkovna',
  paymentMethod: 'prevod',
  termsAccepted: true,
};
const DAY_MS = 24 * 60 * 60 * 1000;

describe('Shop settings', () => {
  let app: TestApp;
  let token: string;

  beforeAll(async () => {
    app = await startTestApp();
    token = await app.signInAdmin();
  });

  afterAll(async () => {
    await app?.close();
  });

  const signedIn = () => ({ Authorization: bearer(token) });
  const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
  /** Edits the one row of a settings route. */
  const editFirst = async (path: string, body: object) => {
    const [row] = (await app.api().get(path).set(signedIn())).body.data;
    return app.api().patch(`${path}/${row.id}`).set(signedIn()).send(body);
  };
  const phrase = async (key: EmailPhraseKey, text: string) => {
    const rows = (await app.api().get('/api/email-phrases').set(signedIn())).body.data as {
      id: string;
      key: string;
    }[];
    const row = rows.find((candidate) => candidate.key === key)!;
    return app.api().patch(`/api/email-phrases/${row.id}`).set(signedIn()).send({ text });
  };
  const CLOSED = { message: 'E-shop teď objednávky nepřijímá.' };
  const placeOrder = async (body: object = {}) => {
    const product = await app
      .api()
      .post('/api/products')
      .set(signedIn())
      .send({ name_cs: 'Mísa', price: 500, stockCount: 1 });
    const placed = await app
      .api()
      .post('/api/checkout')
      .send({ ...CUSTOMER, items: [{ productId: product.body.id, quantity: 1 }], ...body });
    await settle();
    return { placed, productId: product.body.id as string };
  };

  describe('the shop state', () => {
    it('is read by anyone, edited by the admin, never added or removed', async () => {
      const { body } = await app.api().get('/api/shop-state');
      expect(body.data).toHaveLength(1);
      const path = `/api/shop-state/${body.data[0].id}`;
      expect((await app.api().patch(path).send({ mode: 'open' })).status).toBe(401);
      const unknown = await app.api().patch(path).set(signedIn()).send({ mode: 'closed' });
      expect(unknown.status).toBe(400);
      const added = await app.api().post('/api/shop-state').set(signedIn()).send({ mode: 'open' });
      expect(added.status).toBe(403);
      expect((await app.api().delete(path).set(signedIn())).status).toBe(403);
    });

    it('takes no order while paused or hidden, and leaves the stock alone', async () => {
      for (const mode of ['paused', 'hidden']) {
        await editFirst('/api/shop-state', { mode });
        const { placed, productId } = await placeOrder();
        expect(placed.status, mode).toBe(SHOP_CLOSED);
        expect(placed.body).toMatchObject(CLOSED);
        const product = await app.api().get(`/api/products/${productId}`);
        expect(product.body.stockCount).toBe(1);
      }
      await editFirst('/api/shop-state', { mode: 'open' });
      expect((await placeOrder()).placed.status).toBe(201);
    });

    it('takes no order without its row', async () => {
      const row = await app.core.models.ShopState.findOne();
      await app.core.models.ShopState.destroy({ where: {} });
      const { placed } = await placeOrder();
      expect(placed.status).toBe(SHOP_CLOSED);
      expect(placed.body).toMatchObject(CLOSED);
      await app.core.models.ShopState.create(row!.toJSON());
    });
  });

  it('send the notices where the admin says, else to ADMIN_EMAIL', async () => {
    const announcedTo = async () => {
      const before = app.outbox.sent.length;
      await placeOrder();
      return app.outbox.sent
        .slice(before)
        .map((email) => email.to)
        .filter((to) => to !== CUSTOMER.customerEmail);
    };
    expect(await announcedTo()).toEqual([ARTIST_EMAIL]);
    const invalid = await editFirst('/api/order-settings', { notificationEmail: 'klotilda' });
    expect(invalid.status).toBe(400);
    await editFirst('/api/order-settings', { notificationEmail: 'dilna@klotilda.test' });
    expect(await announcedTo()).toEqual(['dilna@klotilda.test']);
    await editFirst('/api/order-settings', { notificationEmail: null });
    expect(await announcedTo()).toEqual([ARTIST_EMAIL]);
  });

  describe('the e-mails’ sentences', () => {
    it('start as the defaults, one row each, edited by the admin only', async () => {
      expect((await app.api().get('/api/email-phrases')).status).toBe(401);
      const rows = (await app.api().get('/api/email-phrases').set(signedIn())).body.data as {
        key: EmailPhraseKey;
        text: string;
      }[];
      expect(rows.map((row) => row.key).sort()).toEqual([...EMAIL_PHRASE_KEYS].sort());
      for (const row of rows) expect(row.text).toBe(DEFAULT_EMAIL_PHRASES[row.key]);
      expect((await phrase('cancel.overdue', '')).status).toBe(400);
    });

    it('go out as the admin worded them, filled from the order', async () => {
      await phrase('order-received.transfer', 'Čekáme na {{castka}}.\n\nPak balíme.');
      await phrase('cancel.overdue', 'Peníze za {{vs}} nedorazily.');
      const before = app.outbox.sent.length;
      const { placed } = await placeOrder();
      const confirmation = app.outbox.sent
        .slice(before)
        .find((email) => email.to === CUSTOMER.customerEmail)!;
      expect(confirmation.text).toContain('Čekáme na 599 Kč.');
      expect(confirmation.text).toContain('Pak balíme.');
      expect(confirmation.text).not.toContain(DEFAULT_EMAIL_PHRASES['order-received.transfer']);

      const check = (days: number) =>
        releaseUnpaidOrders(
          {
            registry: createModelReader(app.core.models),
            sequelize: app.core.sequelize,
            emailService: app.core.emailService,
            jwtSecret: testEnvironment.jwtSecret,
            siteUrl: testEnvironment.siteUrl,
            adminEmail: ARTIST_EMAIL,
            onRestocked: async () => undefined,
          },
          new Date(Date.now() + days * DAY_MS)
        );
      await check(8);
      await check(11.5);
      const cancelled = app.outbox.sent.find(
        (email) =>
          email.to === CUSTOMER.customerEmail &&
          email.text?.includes(`Peníze za ${placed.body.variableSymbol} nedorazily.`)
      );
      expect(cancelled).toBeDefined();
      const order = await app.api().get(`/api/orders/${placed.body.orderId}`).set(signedIn());
      expect(order.body.history).toContain('nedorazily.');
    });

    it('show in the preview unsaved, each on an order that holds it', async () => {
      const text = 'Zkušební věta {{vs}}';
      for (const key of EMAIL_PHRASE_KEYS) {
        const template = key.split('.')[0] as keyof typeof EMAIL_TEMPLATES;
        const { subject, heading, body } = EMAIL_TEMPLATES[template];
        const preview = await app
          .api()
          .post('/api/email-templates/all/preview')
          .set(signedIn())
          .send({
            key: template,
            subject,
            heading,
            body,
            phrases: { [key]: text },
            shownPhrase: key,
          });
        expect(preview.status, key).toBe(200);
        expect(preview.body.text, key).toContain('Zkušební věta 2611011234');
      }
    });

    it('fall back to the default for a row left blank', async () => {
      const key = 'mark-paid.pickup';
      await app.core.models.EmailPhrase.update({ text: ' ' }, { where: { key } });
      const phrases = await resolveEmailPhrases(createModelReader(app.core.models));
      expect(phrases[key]).toBe(DEFAULT_EMAIL_PHRASES[key]);
    });

    it('refuse an unknown sentence in the preview', async () => {
      const { subject, heading, body } = EMAIL_TEMPLATES.cancel;
      const send = (extra: object) =>
        app
          .api()
          .post('/api/email-templates/all/preview')
          .set(signedIn())
          .send({ key: 'cancel', subject, heading, body, ...extra });
      expect((await send({ phrases: { 'cancel.nic': 'X' } })).status).toBe(400);
      expect((await send({ phrases: { 'cancel.unpaid': 5 } })).status).toBe(400);
      expect((await send({ shownPhrase: 'constructor' })).status).toBe(400);
      expect((await send({ phrases: 'text' })).status).toBe(400);
    });
  });

  it('keep the home page’s photos to its places, read by anyone', async () => {
    const upload = (refId: string, headers = {}) =>
      app
        .api()
        .post('/api/files')
        .set(headers)
        .field('refType', 'SiteImage')
        .field('refId', refId)
        .field('role', 'image')
        .attach('file', PNG_SIGNATURE, { filename: 'a.png', contentType: 'image/png' });
    expect((await upload('hero')).status).toBe(401);
    expect((await upload('footer', signedIn())).status).toBe(403);
    expect((await upload('hero', signedIn())).status).toBe(201);
    const listed = await app.api().get('/api/files').query({ refType: 'SiteImage', role: 'image' });
    expect(listed.body.data).toEqual([expect.objectContaining({ refId: 'hero' })]);
  });
});
