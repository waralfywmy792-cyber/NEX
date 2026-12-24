import { readFile, writeFile, readdir, mkdir, stat } from 'node:fs/promises';
import { exec } from 'node:child_process';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { safePath } from './paths.js';

const MAX_READ_BYTES = 200_000;
const MAX_CMD_OUTPUT = 100_000;
const MAX_FETCH_BYTES = 200_000;
const MAX_SEARCH_MATCHES = 200;
const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_TIMEOUT_MS = 120_000;

// Catastrophic patterns are refused outright, even inside the workspace.
const DANGEROUS = [
  /\brm\s+-[a-z]*r[a-z]*f?[a-z]*\s+\/(?:\s|$)/i,
  /\bmkfs(\.|\s)/i,
  /\bdd\s+if=/i,
  /:\s*\(\s*\)\s*\{/,
  /\bsudo\b/i,
  /\bshutdown\b/i,
  /\breboot\b/i,
  /\bchmod\s+-R\s+777\s+\//i,
  /\b(?:curl|wget)\b[^|]*\|\s*(?:sh|bash)\b/i,
];

export function isDangerous(command) {
  return DANGEROUS.some((re) => re.test(command));
}

export function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const p = ip.split('.').map(Number);
    return (
      p[0] === 0 || p[0] === 10 || p[0] === 127 ||
      (p[0] === 169 && p[1] === 254) ||
      (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && p[1] === 168)
    );
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    return l === '::1' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80');
  }
  return false;
}

export const TOOL_DEFS = [
  { type: 'function', function: { name: 'list_files', description: 'List files and folders in a directory inside the workspace.', parameters: { type: 'object', properties: { path: { type: 'string', description: 'Directory path, default "."' } } } } },
  { type: 'function', function: { name: 'read_file', description: 'Read a text file inside the workspace. Returns numbered lines.', parameters: { type: 'object', properties: { path: { type: 'string' }, start: { type: 'integer', description: '1-based first line (optional)' }, end: { type: 'integer', description: '1-based last line (optional)' } }, required: ['path'] } } },
  { type: 'function', function: { name: 'write_file', description: 'Create or overwrite a file inside the workspace with the given content.', parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } } },
  { type: 'function', function: { name: 'edit_file', description: 'Replace an exact substring in a file. old_string must appear exactly once.', parameters: { type: 'object', properties: { path: { type: 'string' }, old_string: { type: 'string' }, new_string: { type: 'string' } }, required: ['path', 'old_string', 'new_string'] } } },
  { type: 'function', function: { name: 'search_files', description: 'Search file contents in the workspace with a regular expression. Returns matching lines.', parameters: { type: 'object', properties: { pattern: { type: 'string', description: 'JavaScript regular expression' }, path: { type: 'string', description: 'Base directory, default "."' }, ignore_case: { type: 'boolean' } }, required: ['pattern'] } } },
  { type: 'function', function: { name: 'run_command', description: 'Run a shell command inside the workspace directory and return stdout/stderr/exit code.', parameters: { type: 'object', properties: { command: { type: 'string' }, timeout_ms: { type: 'integer', description: 'Max runtime in ms (max 120000)' } }, required: ['command'] } } },
  { type: 'function', function: { name: 'fetch_url', description: 'Fetch an http(s) URL and return its status and text body. Private/loopback addresses are refused.', parameters: { type: 'object', properties: { url: { type: 'string' }, method: { type: 'string', description: 'HTTP method, default GET' }, body: { type: 'string' } }, required: ['url'] } } },
  { type: 'function', function: { name: 'web_search', description: 'Search the web (requires TAVILY_API_KEY on the server).', parameters: { type: 'object', properties: { query: { type: 'string' }, max_results: { type: 'integer' } }, required: ['query'] } } },
  { type: 'function', function: { name: 'update_plan', description: 'Record or update your task plan so the user can follow progress.', parameters: { type: 'object', properties: { steps: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, status: { type: 'string', enum: ['todo', 'doing', 'done'] } }, required: ['title'] } } }, required: ['steps'] } } },
];

function truncate(text) {
  if (typeof text !== 'string') return '';
  return text.length <= MAX_CMD_OUTPUT ? text : text.slice(0, MAX_CMD_OUTPUT) + '\n...[truncated]';
}

function runShell(command, { cwd, timeout }) {
  return new Promise((resolve) => {
    exec(command, { cwd, timeout, maxBuffer: MAX_CMD_OUTPUT * 2, shell: '/bin/sh', env: { ...process.env, HOME: cwd } }, (err, stdout, stderr) => {
      resolve({ stdout: truncate(stdout), stderr: truncate(stderr), exitCode: err ? (typeof err.code === 'number' ? err.code : 1) : 0, timedOut: Boolean(err && err.killed) });
    });
  });
}

async function searchWorkspace(workspace, base, re) {
  const results = [];
  async function walk(dir) {
    if (results.length >= MAX_SEARCH_MATCHES) return;
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const e of entries) {
      if (results.length >= MAX_SEARCH_MATCHES) return;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === 'node_modules' || e.name === '.git') continue;
        await walk(full);
      } else {
        const info = await stat(full).catch(() => null);
        if (!info || info.size > 1_000_000) continue;
        const text = await readFile(full, 'utf8').catch(() => null);
        if (text == null) continue;
        const lines = text.split('\n');
        for (let i = 0; i < lines.length; i++) {
          if (re.test(lines[i])) {
            results.push({ path: path.relative(workspace, full), line: i + 1, text: lines[i].slice(0, 200) });
            if (results.length >= MAX_SEARCH_MATCHES) return;
          }
        }
      }
    }
  }
  await walk(base);
  return results;
}

export async function executeTool(name, args = {}, ctx = {}) {
  const workspace = ctx.workspace;
  if (!workspace) throw new Error('No workspace configured.');

  switch (name) {
    case 'list_files': {
      const dir = safePath(workspace, args.path || '.');
      const info = await stat(dir);
      if (!info.isDirectory()) throw new Error('Not a directory.');
      const entries = await readdir(dir, { withFileTypes: true });
      return { path: path.relative(workspace, dir) || '.', entries: entries.map((e) => ({ name: e.name, type: e.isDirectory() ? 'dir' : 'file' })) };
    }
    case 'read_file': {
      const file = safePath(workspace, args.path);
      const buf = await readFile(file);
      if (buf.length > MAX_READ_BYTES) throw new Error('File too large to read.');
      const lines = buf.toString('utf8').split('\n');
      const start = Math.max(1, Number(args.start) || 1);
      const end = Math.min(lines.length, Number(args.end) || lines.length);
      const numbered = [];
      for (let i = start; i <= end; i++) numbered.push(`${i}\t${lines[i - 1]}`);
      return { path: path.relative(workspace, file), totalLines: lines.length, content: numbered.join('\n') };
    }
    case 'write_file': {
      const file = safePath(workspace, args.path);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, String(args.content ?? ''), 'utf8');
      return { path: path.relative(workspace, file), bytes: Buffer.byteLength(String(args.content ?? '')) };
    }
    case 'edit_file': {
      const file = safePath(workspace, args.path);
      const current = await readFile(file, 'utf8');
      const needle = String(args.old_string ?? '');
      if (needle === '') throw new Error('old_string is required.');
      const first = current.indexOf(needle);
      if (first === -1) throw new Error('old_string not found in file.');
      if (current.indexOf(needle, first + 1) !== -1) throw new Error('old_string appears more than once; make it unique.');
      await writeFile(file, current.slice(0, first) + String(args.new_string ?? '') + current.slice(first + needle.length), 'utf8');
      return { path: path.relative(workspace, file), replaced: true };
    }
    case 'search_files': {
      const pattern = String(args.pattern ?? '');
      if (!pattern) throw new Error('pattern is required.');
      let re;
      try { re = new RegExp(pattern, args.ignore_case ? 'i' : ''); } catch { throw new Error('Invalid regular expression.'); }
      const base = safePath(workspace, args.path || '.');
      const matches = await searchWorkspace(workspace, base, re);
      return { pattern, count: matches.length, truncated: matches.length >= MAX_SEARCH_MATCHES, matches };
    }
    case 'run_command': {
      const command = String(args.command ?? '').trim();
      if (!command) throw new Error('command is required.');
      if (isDangerous(command)) return { blocked: true, error: 'Command refused by safety policy.' };
      const timeout = Math.min(Number(args.timeout_ms) || DEFAULT_TIMEOUT_MS, MAX_TIMEOUT_MS);
      return runShell(command, { cwd: workspace, timeout });
    }
    case 'fetch_url': {
      let url;
      try { url = new URL(String(args.url)); } catch { throw new Error('Invalid URL.'); }
      if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Only http/https URLs are allowed.');
      if (process.env.AGENT_ALLOW_PRIVATE_NET !== '1') {
        const host = url.hostname.toLowerCase();
        let ip = net.isIP(host) ? host : null;
        if (!ip) { const r = await dns.lookup(host).catch(() => null); ip = r ? r.address : null; }
        if (host === 'localhost' || (ip && isPrivateIp(ip))) return { blocked: true, error: 'Refused: private or loopback address.' };
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Number(args.timeout_ms) || 15_000);
      try {
        const res = await fetch(url, { method: args.method || 'GET', headers: args.headers || {}, body: args.body, signal: controller.signal, redirect: 'follow' });
        const buf = await res.arrayBuffer();
        const text = Buffer.from(buf).toString('utf8').slice(0, MAX_FETCH_BYTES);
        return { status: res.status, contentType: res.headers.get('content-type'), text };
      } finally {
        clearTimeout(timer);
      }
    }
    case 'web_search': {
      const key = process.env.TAVILY_API_KEY;
      if (!key) return { configured: false, error: 'web_search is not configured (set TAVILY_API_KEY).' };
      const query = String(args.query ?? '').trim();
      if (!query) throw new Error('query is required.');
      const res = await fetch('https://api.tavily.com/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: key, query, max_results: Math.min(Number(args.max_results) || 5, 10) }) });
      const data = await res.json().catch(() => ({}));
      return { query, results: (data.results || []).map((r) => ({ title: r.title, url: r.url, content: String(r.content || '').slice(0, 500) })) };
    }
    case 'update_plan': {
      const steps = Array.isArray(args.steps) ? args.steps : [];
      const plan = steps.map((s) => ({ title: String(s.title || ''), status: ['todo', 'doing', 'done'].includes(s.status) ? s.status : 'todo' }));
      if (ctx.state) ctx.state.plan = plan;
      return { plan };
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}
