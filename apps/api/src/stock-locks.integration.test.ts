import { createSequelize } from '@eleansphere/be-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bearer, startTestApp, TEST_DATABASE_URL } from './test-support/test-app';
import type { TestApp } from './test-support/test-app';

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

/**
 * An order and a cancellation lock the rows of all their pieces. They have to take them in one
 * order: two that take them in different orders wait for each other until Postgres fails one.
 */
describe('Locking the pieces of an order', () => {
  let app: TestApp;
  let token: string;
  let database: ReturnType<typeof createSequelize>;

  beforeAll(async () => {
    app = await startTestApp();
    token = await app.signInAdmin();
    database = createSequelize({ databaseUrl: TEST_DATABASE_URL, ssl: false });
  });

  afterAll(async () => {
    await database?.close();
    await app?.close();
  });

  const createProduct = async () => {
    const response = await app
      .api()
      .post('/api/products')
      .set('Authorization', bearer(token))
      .send({ name_cs: 'Mísa', price: 800, stockCount: 5 });
    return String(response.body.id);
  };

  /**
   * Two products, `first` before `last` by id but behind it in the table (an updated row is
   * written anew at the end), so a read in no particular order meets `last` first.
   */
  const createPair = async () => {
    const ids = [await createProduct(), await createProduct()];
    const table = `"${app.schema}"."Products"`;
    const [rows] = await database.query(`SELECT id FROM ${table} WHERE id IN (:ids) ORDER BY id`, {
      replacements: { ids },
    });
    const [first, last] = (rows as { id: string }[]).map((row) => row.id);
    await database.query(`UPDATE ${table} SET "stockCount" = "stockCount" WHERE id = :first`, {
      replacements: { first },
    });
    return { first, last, items: [first, last].map((productId) => ({ productId, quantity: 1 })) };
  };

  /**
   * Holds `first` while `send` runs into it, then asks for `last` without waiting: it is free
   * only when the request takes the rows in id order.
   */
  const sendAgainstHeldRow = async <T>(
    { first, last }: { first: string; last: string },
    send: () => PromiseLike<T>
  ): Promise<T> => {
    const table = `"${app.schema}"."Products"`;
    const holder = await database.transaction();
    let answer: Promise<T>;
    try {
      const [backend] = await database.query('SELECT pg_backend_pid() AS pid', {
        transaction: holder,
      });
      const { pid } = (backend as { pid: number }[])[0];
      await database.query(`SELECT id FROM ${table} WHERE id = :first FOR UPDATE`, {
        replacements: { first },
        transaction: holder,
      });
      answer = Promise.resolve(send());
      await waitUntilBlockedBy(pid);
      await database.query(`SELECT id FROM ${table} WHERE id = :last FOR UPDATE NOWAIT`, {
        replacements: { last },
        transaction: holder,
      });
    } finally {
      await holder.rollback();
    }
    return answer;
  };

  const waitUntilBlockedBy = async (pid: number) => {
    await expect
      .poll(async () => {
        const [rows] = await database.query(
          'SELECT 1 FROM pg_stat_activity WHERE :pid = ANY(pg_blocking_pids(pid))',
          { replacements: { pid } }
        );
        return rows.length;
      })
      .toBeGreaterThan(0);
  };

  const checkout = (items: object[]) =>
    app
      .api()
      .post('/api/checkout')
      .send({ ...CUSTOMER, items });

  it('takes them in id order when an order is placed', async () => {
    const pair = await createPair();
    const response = await sendAgainstHeldRow(pair, () => checkout(pair.items));
    expect(response.status).toBe(201);
  });

  it('takes them in id order when an order is cancelled', async () => {
    const pair = await createPair();
    const placed = await checkout(pair.items);
    // The order rewrote both rows and left `last` behind `first`: move `first` behind again.
    await database.query(
      `UPDATE "${app.schema}"."Products" SET "stockCount" = "stockCount" WHERE id = :first`,
      { replacements: { first: pair.first } }
    );
    const response = await sendAgainstHeldRow(pair, () =>
      app
        .api()
        .post(`/api/orders/${placed.body.orderId}/actions/cancel`)
        .set('Authorization', bearer(token))
        .send({ notify: false })
    );
    expect(response.status).toBe(200);
  });
});
