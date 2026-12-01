import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import test from 'node:test';
import { FixedWindowRateLimitStore, rateLimit } from './rate-limit.js';

async function withServer(run: (url: string) => Promise<void>) {
  const app = express();
  app.post('/', rateLimit({ max: 1, windowMs: 60_000 }), (_req, res) => {
    res.status(200).json({ success: true });
  });
  const server = app.listen(0);
  await once(server, 'listening');
  const address = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

test('fixed window limits requests and resets at the window boundary', () => {
  const store = new FixedWindowRateLimitStore(2, 100);
  assert.deepEqual(store.consume('user-1', 1_000), {
    allowed: true,
    limit: 2,
    remaining: 1,
    resetAt: 1_100,
  });
  assert.equal(store.consume('user-1', 1_050).remaining, 0);
  assert.equal(store.consume('user-1', 1_099).allowed, false);
  assert.equal(store.consume('user-1', 1_100).allowed, true);
  assert.equal(store.consume('user-2', 1_100).allowed, true);
});

test('periodic cleanup does not reset an active client when the key cache is full', () => {
  const store = new FixedWindowRateLimitStore(1, 10_000, 1);
  for (let index = 0; index < 255; index += 1) store.consume('user-1', 1_000);
  assert.equal(store.consume('user-1', 1_000).allowed, false);
  assert.equal(store.consume('user-1', 1_000).allowed, false);
});

test('rate-limit middleware returns quota headers and retry-after on rejection', async () => {
  await withServer(async (url) => {
    const first = await fetch(url, { method: 'POST' });
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('ratelimit-limit'), '1');
    assert.equal(first.headers.get('ratelimit-remaining'), '0');
    assert.ok(first.headers.get('ratelimit-reset'));

    const second = await fetch(url, { method: 'POST' });
    assert.equal(second.status, 429);
    assert.equal(second.headers.get('ratelimit-remaining'), '0');
    assert.ok(Number(second.headers.get('retry-after')) >= 1);
  });
});
