// Adapter that turns OpenAI Chat Completions into the model function the loop expects.
export function createOpenAIModel({ apiKey, model = 'gpt-4.1', baseUrl = 'https://api.openai.com/v1', timeoutMs = 60_000 }) {
  if (!apiKey) throw new Error('OPENAI_API_KEY is not configured.');
  return async function openaiModel(messages, tools) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages, tools, tool_choice: 'auto', temperature: 0.2 }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        throw new Error(detail?.error?.message || `AI provider returned HTTP ${res.status}.`);
      }
      const data = await res.json();
      const message = data?.choices?.[0]?.message;
      if (!message) throw new Error('AI provider returned an empty message.');
      return message;
    } finally {
      clearTimeout(timer);
    }
  };
}
