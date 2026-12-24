import { TOOL_DEFS, executeTool } from './tools.js';

export const SYSTEM_PROMPT = `You are NEX Agent, a highly capable autonomous coding assistant running inside a sandboxed workspace.
You act by calling tools; you cannot edit the world any other way.

Tools:
- list_files, read_file, search_files  -> inspect the workspace
- write_file, edit_file                -> change files (edit_file replaces a unique substring)
- run_command                          -> run shell commands in the workspace (tests, builds, git)
- fetch_url, web_search                -> read the web (web_search needs a server key)
- update_plan                          -> keep a visible todo list for the user

Working method (be thorough, not reckless):
1. Plan first: call update_plan with the steps you intend to take.
2. Inspect before you change: list and read/search files before editing.
3. Make minimal, correct changes. Prefer edit_file over rewriting whole files.
4. Verify: after changing code, run the relevant tests/commands with run_command and fix failures.
5. Update the plan as you go (todo -> doing -> done).
6. When finished, stop calling tools and reply with a concise summary of what you did and any caveats.
Never try to escape the workspace. If a command is refused or you are unsure, explain instead of guessing.`;

// A model is a function (messages, tools) => assistantMessage (OpenAI chat format):
// { role:'assistant', content, tool_calls?: [{ id, type:'function', function:{ name, arguments } }] }
export async function runAgent({ task, model, workspace, maxSteps = 20, onEvent = () => {} }) {
  if (typeof task !== 'string' || task.trim() === '') throw new Error('A task is required.');
  if (typeof model !== 'function') throw new Error('A model function is required.');
  if (!workspace) throw new Error('A workspace is required.');

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: task.trim() },
  ];
  const state = { plan: [] };
  const steps = [];

  for (let step = 0; step < maxSteps; step++) {
    onEvent({ type: 'step', step });
    const assistant = await model(messages, TOOL_DEFS);
    if (!assistant || typeof assistant !== 'object') throw new Error('Model returned an invalid message.');

    const toolCalls = Array.isArray(assistant.tool_calls) ? assistant.tool_calls : [];
    if (assistant.content) onEvent({ type: 'assistant', content: assistant.content });

    if (toolCalls.length === 0) {
      return { answer: assistant.content || '', steps, plan: state.plan, finished: true };
    }

    messages.push({ role: 'assistant', content: assistant.content || null, tool_calls: toolCalls });

    for (const call of toolCalls) {
      const name = call?.function?.name;
      let args = {};
      try { args = JSON.parse(call?.function?.arguments || '{}'); } catch { args = {}; }
      onEvent({ type: 'tool_call', id: call.id, name, args });

      let result;
      try {
        result = await executeTool(name, args, { workspace, state });
      } catch (err) {
        result = { error: err.message };
      }
      onEvent({ type: 'tool_result', id: call.id, name, result });
      if (name === 'update_plan' && !result.error) onEvent({ type: 'plan', plan: state.plan });
      steps.push({ name, args, result });

      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result).slice(0, 20_000) });
    }
  }

  return { answer: '(stopped: reached the maximum number of steps)', steps, plan: state.plan, finished: false };
}
