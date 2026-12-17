import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { app } from '../src/app.js';

async function withServer(run) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

test('health endpoint returns service status', async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok', service: 'nex-api' });
  });
});

test('feed returns video items', async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/v1/videos`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.ok(body.items.length >= 1);
    assert.equal(typeof body.items[0].id, 'string');
    assert.equal(body.page.nextCursor, null);
  });
});

test('missing video returns 404', async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/v1/videos/not-here`);
    const body = await response.json();
    assert.equal(response.status, 404);
    assert.equal(body.error.code, 'VIDEO_NOT_FOUND');
  });
});
