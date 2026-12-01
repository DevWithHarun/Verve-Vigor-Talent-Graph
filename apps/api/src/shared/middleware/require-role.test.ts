import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import test from 'node:test';
import {
  createRequireRoleMiddleware,
  type RoleRepository,
} from './require-role.js';

async function withServer(app: express.Express, run: (url: string) => Promise<void>) {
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

test('role middleware distinguishes missing, invalid, unauthorized, and authorized users', async () => {
  const repository: RoleRepository = {
    async verifyToken(token) {
      return token === 'valid-token' || token === 'member-token' ? token : null;
    },
    async getRole(uid) {
      return uid === 'member-token' ? 'athlete' : 'admin';
    },
  };
  const app = express();
  app.get('/', createRequireRoleMiddleware(['admin'], repository), (_req, res) => {
    res.json(res.locals.authUser);
  });

  await withServer(app, async (url) => {
    const missing = await fetch(url);
    assert.equal(missing.status, 401);

    const invalid = await fetch(url, { headers: { Authorization: 'Bearer invalid-token' } });
    assert.equal(invalid.status, 401);

    const forbidden = await fetch(url, { headers: { Authorization: 'Bearer member-token' } });
    assert.equal(forbidden.status, 403);

    const allowed = await fetch(url, { headers: { Authorization: 'Bearer valid-token' } });
    assert.equal(allowed.status, 200);
    assert.deepEqual(await allowed.json(), { uid: 'valid-token', role: 'admin' });
  });
});
