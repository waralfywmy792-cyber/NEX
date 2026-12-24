import { TOOL_DEFS, executeTool } from './tools.js';

export const SYSTEM_PROMPT = `You are NEX Agent, an autonomous coding assistant running inside a sandboxed workspace.
You act by calling tools: list_files, read_file, write_file, edit_file, run_command.
Rules:
- Inspect before you change: list and read files before editing them.
- Make minimal, correct changes. Prefer edit_file over rewriting whole files.
- run_command executes inside the workspace only; never try to escape it.
- When the task is done, stop calling tools and reply with a short summary of what you did.
- If you are blocked or unsure, explain clearly instead of guessing.`;

// A model is a function (messages, tools) => assistantMessage (OpenAI chat format).
// It must return { role:'assistant', content, tool_calls? } where tool_calls entries
// look like { id, type:'function', function:{ name, arguments } }.
export async function runAgent({ task, model, workspace, maxSteps = 12, onEvent = () => {} }) {
  if (typeof task !== 'string' || task.trim() === '') throw new Error('A task is required.');
  if (typeof model !== 'function') throw new Error('A model function is required.');
  if (!workspace) throw new Error('A workspace is required.');

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: task.trim() },
  ];
  const steps = [];

  for (let step = 0; step < maxSteps; step++) {
    onEvent({ type: 'step', step });
    const assistant = await model(messages, TOOL_DEFS);
    if (!assistant || typeof assistant !== 'object') throw new Error('Model returned an invalid message.');

    const toolCalls = Array.isArray(assistant.tool_calls) ? assistant.tool_calls : [];
    if (assistant.content) onEvent({ type: 'assistant', content: assistant.content });

    if (toolCalls.length === 0) {
      return { answer: assistant.content || '', steps, finished: true };
    }

    messages.push({
      role: 'assistant',
      content: assistant.content || null,
      tool_calls: toolCalls,
    });

    for (const call of toolCalls) {
      const name = call?.function?.name;
      let args = {};
      try {
        args = JSON.parse(call?.function?.arguments || '{}');
      } catch {
        args = {};
      }
      onEvent({ type: 'tool_call', id: call.id, name, args });

      let result;
      try {
        result = await executeTool(name, args, { workspace });
      } catch (err) {
        result = { error: err.message };
      }
      onEvent({ type: 'tool_result', id: call.id, name, result });
      steps.push({ name, args, result });

      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(result).slice(0, 20_000),
      });
    }
  }

  return { answer: '(stopped: reached the maximum number of steps)', steps, finished: false };
}
