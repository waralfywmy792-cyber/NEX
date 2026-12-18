import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { app } from '../src/app.js';

async function withServer(run) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

test('health endpoint identifies the NEX AI service', async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok', service: 'nex-ai' });
  });
});

test('AI status never exposes provider credentials', async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/ai/status`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(typeof body.configured, 'boolean');
    assert.equal('apiKey' in body, false);
    assert.equal('key' in body, false);
  });
});

test('chat endpoint validates messages before checking provider configuration', async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [] }),
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'INVALID_MESSAGES');
  });
});

test('chat endpoint reports missing provider configuration safely for valid messages', async () => {
  if (process.env.AI_API_KEY) return;
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'مرحبا' }] }),
    });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.code, 'AI_NOT_CONFIGURED');
  });
});

test('unknown paths return a JSON 404', async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/missing`);
    assert.equal(response.status, 404);
    assert.equal((await response.json()).error.code, 'NOT_FOUND');
  });
});

test('web root serves the NEX AI application', async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/`);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /NEX — مساعدك الذكي/);
  });
});
