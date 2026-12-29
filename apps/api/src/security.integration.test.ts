import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ADMIN_EMAIL,
  bearer,
  PASSWORD,
  PNG_SIGNATURE,
  startTestApp,
} from './test-support/test-app';
import type { TestApp } from './test-support/test-app';

const WINDOW_MS = 60_000;

describe('Files', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await startTestApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('refuses an anonymous upload without reading it', async () => {
    // A field the upload parser rejects: 401 rather than its error means it never ran.
    const response = await app
      .api()
      .post('/api/files')
      .attach('unexpected', PNG_SIGNATURE, 'photo.png');
    expect(response.status).toBe(401);
  });

  it('lists no files to a visitor', async () => {
    expect((await app.api().get('/api/files')).status).toBe(401);
  });
});

describe('Sessions', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await startTestApp();
    await app.signInAdmin();
  });

  afterAll(async () => {
    await app?.close();
  });

  const signIn = async () => {
    const login = await app
      .api()
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: PASSWORD });
    expect(login.status).toBe(200);
    return String(login.body.refreshToken);
  };
  const refresh = (refreshToken: string, path = '/api/auth/refresh') =>
    app.api().post(path).send({ refreshToken });
  const ageSignIns = (days: number) =>
    app.core.models.RefreshToken.sequelize!.query(
      `UPDATE "${app.schema}"."RefreshTokens" SET "createdAt" = now() - interval '${days} days'`
    );

  it('rotates the refresh token of a recent sign-in', async () => {
    const token = await signIn();
    await ageSignIns(89);
    expect((await refresh(token)).status).toBe(200);
  });

  it('ends a sign-in 90 days after its login, however the refresh route is spelled', async () => {
    for (const path of ['/api/auth/refresh', '/API/Auth/Refresh/']) {
      const token = await signIn();
      await ageSignIns(91);
      expect((await refresh(token, path)).status).toBe(401);
    }
  });

  it("counts from the login, not from the token's last rotation", async () => {
    const first = await signIn();
    const rotation = await refresh(first);
    expect(rotation.status).toBe(200);
    const rotated = String(rotation.body.refreshToken);
    const [firstId] = first.split('.');
    await app.core.models.RefreshToken.sequelize!.query(
      `UPDATE "${app.schema}"."RefreshTokens" SET "createdAt" = now() - interval '91 days' WHERE id = '${firstId}'`
    );
    expect((await refresh(rotated)).status).toBe(401);
  });

  it('gives sign-ins and their spellings one budget', async () => {
    const limited = await startTestApp({ rateLimit: { windowMs: WINDOW_MS, max: 2 } });
    try {
      const attempt = (path: string) =>
        limited.api().post(path).send({ email: ADMIN_EMAIL, password: 'wrong-password' });
      expect((await attempt('/api/auth/login')).status).toBe(401);
      expect((await attempt('/API/auth/login')).status).toBe(401);
      expect((await attempt('/api/auth/LOGIN/')).status).toBe(429);
    } finally {
      await limited.close();
    }
  });
});

describe('Checkout abuse', () => {
  let app: TestApp;
  let token: string;
  let productId: string;

  const CUSTOMER = {
    customerFirstName: 'Jana',
    customerLastName: 'Nováková',
    customerEmail: 'jana@example.cz',
    street: 'nám.Míru 1',
    city: 'Praha',
    zip: '11000',
    shippingMethod: 'zasilkovna',
    paymentMethod: 'prevod',
    termsAccepted: true,
  };

  beforeAll(async () => {
    app = await startTestApp({
      rateLimit: { windowMs: WINDOW_MS, max: 100 },
      recipientRateLimit: { windowMs: WINDOW_MS, max: 2 },
    });
    token = await app.signInAdmin();
    const product = await app
      .api()
      .post('/api/products')
      .set('Authorization', bearer(token))
      .send({ name_cs: 'Mísa', price: 800, stockCount: 50 });
    productId = String(product.body.id);
  });

  afterAll(async () => {
    await app?.close();
  });

  const checkout = (body: object) =>
    app
      .api()
      .post('/api/checkout')
      .send({ ...CUSTOMER, items: [{ productId, quantity: 1 }], ...body });

  it('repeats no link or paragraph in the confirmation', async () => {
    const before = app.outbox.sent.length;
    const response = await checkout({
      customerEmail: 'links@example.cz',
      customerFirstName: 'www.evil.example',
      street: 'https://evil.example/pay',
      city: 'Praha\nVaše objednávka byla zrušena',
    });
    expect(response.status).toBe(201);
    await vi.waitFor(() => expect(app.outbox.sent.length).toBeGreaterThanOrEqual(before + 2));
    for (const message of app.outbox.sent.slice(before)) {
      const written = `${message.subject}\n${message.text}\n${message.html}`;
      expect(written).not.toContain('www.evil');
      expect(written).not.toContain('evil.example/pay');
      expect(written).not.toMatch(/Praha\s*\n\s*Vaše/);
    }
  });

  it('takes one bare address, not a list or a display name', async () => {
    for (const customerEmail of [
      'a,victim@example.cz',
      'a<victim@example.cz>',
      'victim@gm\u00ADail.com',
      'victim@\uFF47mail.com',
      'victim@gmail.c\u200Bom',
    ]) {
      const response = await checkout({ customerEmail });
      expect(response.status).toBe(400);
      expect(response.body.issues).toEqual([expect.objectContaining({ path: 'customerEmail' })]);
    }
  });

  it('limits the orders naming one mailbox, however its address is written', async () => {
    expect((await checkout({ customerEmail: 'victim@gmail.com' })).status).toBe(201);
    expect((await checkout({ customerEmail: 'Vic.tim+1@googlemail.com' })).status).toBe(201);
    expect((await checkout({ customerEmail: 'v.ictim+2@gmail.com.' })).status).toBe(429);
    expect((await checkout({ customerEmail: 'someone-else@gmail.com' })).status).toBe(201);
  });

  it('counts only placed orders, so refused attempts lock nobody out', async () => {
    const customerEmail = 'retry@example.cz';
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect((await checkout({ customerEmail, items: [] })).status).toBe(400);
      // Refused inside the order's transaction: newer terms were published meanwhile.
      expect((await checkout({ customerEmail, termsVersion: '2000-01-01' })).status).toBe(412);
    }
    expect((await checkout({ customerEmail })).status).toBe(201);
  });

  it('holds the limit when the orders arrive together', async () => {
    const orders = Array.from({ length: 6 }, () => checkout({ customerEmail: 'burst@example.cz' }));
    const statuses = (await Promise.all(orders)).map((response) => response.status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(2);
  });
});
