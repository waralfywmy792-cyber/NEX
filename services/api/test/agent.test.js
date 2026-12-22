import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';

process.env.NEX_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nex-agent-test-'));
const { app } = await import('../src/app.js');

async function withServer(run) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try { await run(`http://127.0.0.1:${server.address().port}`); }
  finally { server.close(); await once(server, 'close'); }
}

test('agent endpoints require an authenticated NEX session', async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/web/agent/status`);
    assert.equal(response.status, 401);
  });
});

test('agent chat reports missing provider configuration without exposing secrets', async () => {
  await withServer(async (base) => {
    const registration = await fetch(`${base}/api/web/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'agentuser', email: 'agent@example.com', password: 'password-123' }),
    });
    assert.equal(registration.status, 201);
    const cookie = registration.headers.get('set-cookie').split(';')[0];
    const response = await fetch(`${base}/api/web/agent/chat`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'مرحبا' }),
    });
    assert.equal(response.status, 503);
    const data = await response.json();
    assert.equal(data.error.code, 'AI_NOT_CONFIGURED');
  });
});

test('GitHub repository endpoint is protected and reports missing server token', async () => {
  const previous = process.env.NEX_GITHUB_TOKEN;
  delete process.env.NEX_GITHUB_TOKEN;
  try {
    await withServer(async (base) => {
      const anonymous = await fetch(`${base}/api/web/agent/github/repositories`);
      assert.equal(anonymous.status, 401);
      const registration = await fetch(`${base}/api/web/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'githubuser', email: 'github@example.com', password: 'password-123' }),
      });
      const cookie = registration.headers.get('set-cookie').split(';')[0];
      const response = await fetch(`${base}/api/web/agent/github/repositories`, { headers: { Cookie: cookie } });
      assert.equal(response.status, 503);
      assert.equal((await response.json()).error.code, 'GITHUB_NOT_CONFIGURED');
    });
  } finally {
    if (previous === undefined) delete process.env.NEX_GITHUB_TOKEN;
    else process.env.NEX_GITHUB_TOKEN = previous;
  }
});
