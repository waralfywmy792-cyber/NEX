import express from 'express';

export const aiRouter = express.Router();

const MAX_MESSAGE_CHARS = 12000;
const MAX_MESSAGES = 30;
const windows = new Map();

function rateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip || 'unknown';
  const recent = (windows.get(key) || []).filter((time) => now - time < 60_000);
  if (recent.length >= 20) {
    return res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'طلبات كثيرة. انتظر دقيقة وحاول مرة أخرى.' } });
  }
  recent.push(now);
  windows.set(key, recent);
  return next();
}

aiRouter.get('/status', (_req, res) => {
  res.json({
    configured: Boolean(process.env.AI_API_KEY),
    model: process.env.AI_MODEL || 'not-configured',
  });
});

aiRouter.post('/chat', rateLimit, async (req, res) => {
  const messages = req.body?.messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
    return res.status(400).json({ error: { code: 'INVALID_MESSAGES', message: 'المحادثة غير صالحة.' } });
  }

  const safeMessages = [];
  for (const item of messages) {
    if (!item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string') continue;
    const content = item.content.trim();
    if (!content || content.length > MAX_MESSAGE_CHARS) {
      return res.status(400).json({ error: { code: 'INVALID_MESSAGE', message: 'الرسالة فارغة أو طويلة جداً.' } });
    }
    safeMessages.push({ role: item.role, content });
  }
  if (!safeMessages.length || safeMessages[safeMessages.length - 1].role !== 'user') {
    return res.status(400).json({ error: { code: 'INVALID_MESSAGES', message: 'أرسل رسالة مستخدم أخيرة.' } });
  }

  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: { code: 'AI_NOT_CONFIGURED', message: 'خدمة الذكاء الاصطناعي لم تُربط بعد. أضف مفتاح المزود في إعدادات الخادم.' },
    });
  }

  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = process.env.AI_MODEL || 'gpt-4o-mini';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);

  try {
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: 'You are NEX, a helpful, accurate AI assistant. Reply in the language used by the user. Be clear and honest about uncertainty. Never claim to have performed actions you did not perform.' },
          ...safeMessages,
        ],
        temperature: 0.7,
      }),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = upstream.status === 401
        ? 'مفتاح الذكاء الاصطناعي غير صالح.'
        : upstream.status === 429
          ? 'وصلت إلى حد الاستخدام لدى مزود الذكاء الاصطناعي.'
          : 'مزود الذكاء الاصطناعي لم يتمكن من إكمال الطلب.';
      return res.status(upstream.status === 429 ? 429 : 502).json({
        error: { code: 'AI_PROVIDER_ERROR', message },
      });
    }
    const answer = data.choices?.[0]?.message?.content;
    if (typeof answer !== 'string' || !answer.trim()) {
      return res.status(502).json({ error: { code: 'EMPTY_AI_RESPONSE', message: 'وصل رد فارغ من مزود الذكاء الاصطناعي.' } });
    }
    return res.json({ message: { role: 'assistant', content: answer.trim() }, model });
  } catch (error) {
    const message = error?.name === 'AbortError'
      ? 'استغرق الرد وقتاً طويلاً. حاول مرة أخرى.'
      : 'تعذر الاتصال بمزود الذكاء الاصطناعي.';
    return res.status(502).json({ error: { code: 'AI_CONNECTION_ERROR', message } });
  } finally {
    clearTimeout(timeout);
  }
});
