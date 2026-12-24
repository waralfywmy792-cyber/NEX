import { readFile, writeFile, readdir, mkdir, stat } from 'node:fs/promises';
import { exec } from 'node:child_process';
import path from 'node:path';
import { safePath } from './paths.js';

const MAX_READ_BYTES = 200_000;
const MAX_CMD_OUTPUT = 100_000;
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

// OpenAI-style tool schema (function calling).
export const TOOL_DEFS = [
  {
    type: 'function',
    function: {
      name: 'list_files',
      description: 'List files and folders in a directory inside the workspace.',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string', description: 'Directory path, default "."' } },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Read a text file inside the workspace. Returns numbered lines.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          start: { type: 'integer', description: '1-based first line (optional)' },
          end: { type: 'integer', description: '1-based last line (optional)' },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: 'Create or overwrite a file inside the workspace with the given content.',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string' }, content: { type: 'string' } },
        required: ['path', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'edit_file',
      description: 'Replace an exact substring in a file. old_string must appear exactly once.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          old_string: { type: 'string' },
          new_string: { type: 'string' },
        },
        required: ['path', 'old_string', 'new_string'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_command',
      description: 'Run a shell command inside the workspace directory and return stdout/stderr/exit code.',
      parameters: {
        type: 'object',
        properties: {
          command: { type: 'string' },
          timeout_ms: { type: 'integer', description: 'Max runtime in ms (max 120000)' },
        },
        required: ['command'],
      },
    },
  },
];

function truncate(text) {
  if (typeof text !== 'string') return '';
  if (text.length <= MAX_CMD_OUTPUT) return text;
  return text.slice(0, MAX_CMD_OUTPUT) + '\n...[truncated]';
}

function runShell(command, { cwd, timeout }) {
  return new Promise((resolve) => {
    exec(
      command,
      { cwd, timeout, maxBuffer: MAX_CMD_OUTPUT * 2, shell: '/bin/sh', env: { ...process.env, HOME: cwd } },
      (err, stdout, stderr) => {
        resolve({
          stdout: truncate(stdout),
          stderr: truncate(stderr),
          exitCode: err ? (typeof err.code === 'number' ? err.code : 1) : 0,
          timedOut: Boolean(err && err.killed),
        });
      },
    );
  });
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
      return {
        path: path.relative(workspace, dir) || '.',
        entries: entries.map((e) => ({ name: e.name, type: e.isDirectory() ? 'dir' : 'file' })),
      };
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
      const updated = current.slice(0, first) + String(args.new_string ?? '') + current.slice(first + needle.length);
      await writeFile(file, updated, 'utf8');
      return { path: path.relative(workspace, file), replaced: true };
    }
    case 'run_command': {
      const command = String(args.command ?? '').trim();
      if (!command) throw new Error('command is required.');
      if (isDangerous(command)) return { blocked: true, error: 'Command refused by safety policy.' };
      const timeout = Math.min(Number(args.timeout_ms) || DEFAULT_TIMEOUT_MS, MAX_TIMEOUT_MS);
      return runShell(command, { cwd: workspace, timeout });
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}
