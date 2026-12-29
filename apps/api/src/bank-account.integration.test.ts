import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ADMIN_EMAIL,
  ARTIST_EMAIL,
  bearer,
  PASSWORD,
  startTestApp,
  testEnvironment,
} from './test-support/test-app';
import type { TestApp } from './test-support/test-app';

const PATH = '/api/bank-account';
const NEW_ACCOUNT = { iban: 'CZ6508000000192000145399', bic: null, display: '19-2000145399/0800' };
const FIO = '2000145399/2010';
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

describe('The bank account', () => {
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
  const change = (body: object) => app.api().put(PATH).set(signedIn()).send(body);
  const current = async () => (await app.api().get(PATH).set(signedIn())).body;
  const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

  it('is the one from the variables until the admin sets one, and only the admin reads it', async () => {
    expect((await app.api().get(PATH)).status).toBe(401);
    expect((await app.api().put(PATH).send({ account: FIO, password: PASSWORD })).status).toBe(401);
    expect(await current()).toEqual(testEnvironment.bankAccount);
  });

  it('changes only with the password of the admin who asks', async () => {
    await app.signInAdmin('druhy@klotilda.test');
    const before = app.outbox.sent.length;
    const refused = await change({ account: FIO, password: 'not-the-password' });
    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({ message: 'Heslo nesouhlasí.' });
    expect((await change({ account: FIO })).status).toBe(400);
    expect(await current()).toEqual(testEnvironment.bankAccount);
    expect(app.outbox.sent).toHaveLength(before);
  });

  it('refuses a number that fails its own check, and a broken BIC', async () => {
    const typo = await change({ account: '19-2000145398/0800', password: PASSWORD });
    expect(typo.status).toBe(400);
    expect(typo.body.issues).toEqual([expect.objectContaining({ path: 'account' })]);
    const bic = await change({ account: FIO, bic: 'FIOB', password: PASSWORD });
    expect(bic.body.issues).toEqual([expect.objectContaining({ path: 'bic' })]);
    expect(await current()).toEqual(testEnvironment.bankAccount);
  });

  it('tells everyone about a change, whatever the notices’ address says', async () => {
    const { body } = await app.api().get('/api/order-settings').set(signedIn());
    await app
      .api()
      .patch(`/api/order-settings/${body.data[0].id}`)
      .set(signedIn())
      .send({ notificationEmail: 'jinam@klotilda.test' });
    const before = app.outbox.sent.length;
    const changed = await change({ account: FIO, bic: 'fio b cz pp xxx', password: PASSWORD });
    expect(changed.status).toBe(200);
    expect(changed.body).toMatchObject({
      account: { display: FIO, bic: 'FIOBCZPPXXX' },
      notice: 'sent',
    });
    const notices = app.outbox.sent.slice(before);
    expect(notices.map((email) => email.to).sort()).toEqual(
      [ADMIN_EMAIL, ARTIST_EMAIL, 'druhy@klotilda.test', 'jinam@klotilda.test'].sort()
    );
    expect(notices[0].text).toContain(FIO);
    expect(notices[0].text).toContain(testEnvironment.bankAccount.display);
    expect(notices[0].text).toContain(ADMIN_EMAIL);
  });

  it('is where the next order is paid to, in the answer and in the e-mail', async () => {
    const product = await app
      .api()
      .post('/api/products')
      .set(signedIn())
      .send({ name_cs: 'Mísa', price: 500 });
    const before = app.outbox.sent.length;
    const placed = await app
      .api()
      .post('/api/checkout')
      .send({ ...CUSTOMER, items: [{ productId: product.body.id, quantity: 1 }] });
    expect(placed.body.bankAccount).toBe(FIO);
    await settle();
    const confirmation = app.outbox.sent
      .slice(before)
      .find((email) => email.to === CUSTOMER.customerEmail);
    expect(confirmation?.text).toContain(FIO);
  });

  it('stays one row, and saving the same number sends nothing', async () => {
    const answers = await Promise.all([
      change({ account: NEW_ACCOUNT.iban, password: PASSWORD }),
      change({ account: NEW_ACCOUNT.display, password: PASSWORD }),
    ]);
    expect(answers.map((answer) => answer.body.notice).sort()).toEqual(['sent', 'skipped']);
    expect(await current()).toEqual(NEW_ACCOUNT);
    expect(await app.core.models.BankAccount.count()).toBe(1);
  });

  it('says so when any of the notices failed', async () => {
    const send = app.outbox.send.bind(app.outbox);
    const failing = vi.spyOn(app.outbox, 'send').mockImplementation(async (message) => {
      if (message.to === ARTIST_EMAIL) throw new Error('mailbox full');
      return send(message);
    });
    try {
      const changed = await change({ account: FIO, password: PASSWORD });
      expect(changed.body.notice).toBe('failed');
      expect(await current()).toMatchObject({ display: FIO });
    } finally {
      failing.mockRestore();
    }
  });

  it('has no CRUD routes around the password', async () => {
    const row = await app.core.models.BankAccount.findOne();
    const path = `${PATH}/${row?.get('id')}`;
    expect((await app.api().patch(path).set(signedIn()).send({ display: 'X' })).status).toBe(404);
    expect((await app.api().post(PATH).set(signedIn()).send(NEW_ACCOUNT)).status).toBe(404);
    expect((await app.api().delete(path).set(signedIn())).status).toBe(404);
  });
});

describe('The bank account under guessing', () => {
  it('stops taking passwords from an account after too many', async () => {
    const app = await startTestApp({ rateLimit: { windowMs: 60_000, max: 3 } });
    try {
      const token = await app.signInAdmin();
      const guess = (password: string) =>
        app
          .api()
          .put(PATH)
          .set({ Authorization: bearer(token) })
          .send({ account: FIO, password });
      const statuses = [];
      for (const password of ['a', 'b', 'c', PASSWORD]) {
        statuses.push((await guess(password)).status);
      }
      expect(statuses).toEqual([403, 403, 403, 429]);
    } finally {
      await app.close();
    }
  });
});
