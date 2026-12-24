import express from 'express';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { runAgent } from '../agent/loop.js';
import { createOpenAIModel } from '../agent/openai.js';

// Agent routes: run an autonomous coding task inside a per-user workspace.
// Mounted at /api, so endpoints are /api/agent/run and /api/agent/stream.
export function agentRouter({ auth }) {
  const router = express.Router();
  const root = process.env.AGENT_WORKSPACE_ROOT || path.resolve(process.cwd(), 'workspaces');
  const maxSteps = Number(process.env.AGENT_MAX_STEPS) || 20;

  async function workspaceFor(userId) {
    const ws = path.join(root, String(userId));
    await mkdir(ws, { recursive: true });
    return ws;
  }

  function getModel() {
    if (!process.env.OPENAI_API_KEY) {
      const err = new Error('AI provider key is not configured on the server.');
      err.status = 503;
      throw err;
    }
    return createOpenAIModel({
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || 'gpt-4.1',
      baseUrl: process.env.OPENAI_BASE_URL || undefined,
    });
  }

  function readTask(body) {
    const task = body && body.task;
    if (typeof task !== 'string' || task.trim() === '' || task.length > 20000) {
      const err = new Error('Task must be 1-20000 characters.');
      err.status = 400;
      throw err;
    }
    return task.trim();
  }

  router.post('/agent/run', auth, async (req, res) => {
    try {
      const task = readTask(req.body);
      const model = getModel();
      const workspace = await workspaceFor(req.user.id);
      const result = await runAgent({ task, model, workspace, maxSteps });
      res.json({ answer: result.answer, finished: result.finished, plan: result.plan, steps: result.steps });
    } catch (err) {
      res.status(err.status || 502).json({ error: err.status ? err.message : 'Agent run failed.' });
    }
  });

  router.post('/agent/stream', auth, async (req, res) => {
    try {
      const task = readTask(req.body);
      const model = getModel();
      const workspace = await workspaceFor(req.user.id);
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-store',
        Connection: 'keep-alive',
      });
      const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
      const result = await runAgent({ task, model, workspace, maxSteps, onEvent: send });
      send({ type: 'done', answer: result.answer, finished: result.finished, plan: result.plan });
      res.end();
    } catch (err) {
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: err.message })}\n\n`);
        res.end();
      } else {
        res.status(err.status || 502).json({ error: err.status ? err.message : 'Agent run failed.' });
      }
    }
  });

  return router;
}
