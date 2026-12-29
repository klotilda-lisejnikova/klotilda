import { EventEmitter } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Request, Response } from 'express';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createWebRevalidator } from './revalidate-web';

/** Longer than the revalidator's debounce. */
const QUIET_MS = 1300;
const quiet = () => new Promise((resolve) => setTimeout(resolve, QUIET_MS));

describe('Website revalidation', () => {
  const calls: (string | undefined)[] = [];
  const website = createServer((req, res) => {
    calls.push(req.headers.authorization);
    res.end('{}');
  });
  let revalidator: ReturnType<typeof createWebRevalidator>;

  beforeAll(async () => {
    await new Promise<void>((resolve) => website.listen(0, resolve));
    const { port } = website.address() as AddressInfo;
    revalidator = createWebRevalidator({
      url: `http://127.0.0.1:${port}/api/revalidate`,
      secret: 's3cret',
    });
  });

  afterAll(() => {
    website.close();
  });

  /** A request through the middleware, answered with `status`. */
  function send(method: string, path: string, status = 200) {
    const res = Object.assign(new EventEmitter(), { statusCode: status });
    revalidator({ method, path } as Request, res as unknown as Response, () => undefined);
    res.emit('finish');
  }

  it('tells the website once after a burst of changes to the catalogue', async () => {
    calls.length = 0;
    send('POST', '/api/products', 201);
    send('POST', '/api/files', 201);
    send('GET', '/api/products');
    await vi.waitFor(() => expect(calls).toHaveLength(1), { timeout: 3000 });
    await quiet();
    expect(calls).toEqual(['Bearer s3cret']);
  });

  it('ignores reads, failures and order changes that leave the stock alone', async () => {
    calls.length = 0;
    send('GET', '/api/products');
    send('POST', '/api/categories', 400);
    send('PATCH', '/api/orders/ord1');
    await quiet();
    expect(calls).toEqual([]);

    send('POST', '/api/orders/ord1/actions/cancel');
    await vi.waitFor(() => expect(calls).toHaveLength(1), { timeout: 3000 });
  });

  it('tells the website when the shop opens or closes', async () => {
    await quiet();
    calls.length = 0;
    send('PATCH', '/api/shop-state/sst1');
    await vi.waitFor(() => expect(calls).toHaveLength(1), { timeout: 3000 });
  });

  it("tells the website when the seller's details change", async () => {
    await quiet();
    calls.length = 0;
    send('PATCH', '/api/seller/sel1');
    await vi.waitFor(() => expect(calls).toHaveLength(1), { timeout: 3000 });
  });

  it.each(['shipping-methods/shp1', 'payment-methods/all/order'])(
    'tells the website when a method it names changes (%s)',
    async (path) => {
      await quiet();
      calls.length = 0;
      send('PATCH', `/api/${path}`);
      await vi.waitFor(() => expect(calls).toHaveLength(1), { timeout: 3000 });
    }
  );

  it("tells the website when the site's texts change", async () => {
    await quiet();
    calls.length = 0;
    send('PATCH', '/api/site-texts/stx1');
    await vi.waitFor(() => expect(calls).toHaveLength(1), { timeout: 3000 });
  });

  it('tells the website when a legal text is published, not while its draft is edited', async () => {
    await quiet();
    calls.length = 0;
    send('PUT', '/api/legal-documents/terms/draft');
    send('POST', '/api/legal-documents/terms/draft');
    await quiet();
    expect(calls).toEqual([]);
    send('POST', '/api/legal-documents/terms/draft/publish');
    await vi.waitFor(() => expect(calls).toHaveLength(1), { timeout: 3000 });
  });

  it('tells the website when the admin decides on a review, not when one is written', async () => {
    await quiet();
    calls.length = 0;
    send('POST', '/api/reviews/all/invitation', 201);
    send('POST', '/api/orders/ord1/review-request');
    await quiet();
    expect(calls).toEqual([]);

    send('PATCH', '/api/reviews/rev1');
    await vi.waitFor(() => expect(calls).toHaveLength(1), { timeout: 3000 });

    await quiet();
    calls.length = 0;
    send('DELETE', '/api/reviews/rev1/');
    await vi.waitFor(() => expect(calls).toHaveLength(1), { timeout: 3000 });
  });
});
