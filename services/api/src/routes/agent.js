import { Router } from 'express';
import { userFromToken } from '../web-store.js';

export const agentRouter = Router();

function currentUser(req) {
  const raw = req.headers.cookie || '';
  const tokenPart = raw.split(';').map((part) => part.trim()).find((part) => part.startsWith('nex_session='));
  if (!tokenPart) return null;
  try { return userFromToken(decodeURIComponent(tokenPart.slice('nex_session='.length))); }
  catch { return null; }
}

function requireUser(req, res, next) {
  req.user = currentUser(req);
  if (!req.user) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'سجل دخولك الأول.' } });
  return next();
}

const baseUrl = () => (process.env.NEX_AI_BASE_URL || 'https://api.openai.com/v1').replace(/\\/$/, '');
const githubToken = () => process.env.NEX_GITHUB_TOKEN || '';

agentRouter.get('/status', requireUser, (_req, res) => {
  res.json({
    agent: 'ready',
    aiConfigured: Boolean(process.env.NEX_AI_API_KEY && process.env.NEX_AI_MODEL),
    connections: {
      github: Boolean(githubToken()),
      termux: false,
    },
    capabilities: {
      github: githubToken() ? ['list_repositories'] : [],
      termux: [],
    },
    message: 'GitHub يستخدم مفتاحًا محفوظًا على السيرفر للقراءة فقط. Termux يحتاج تثبيت عميل الربط على الهاتف.',
  });
});

agentRouter.get('/github/repositories', requireUser, async (_req, res) => {
  const token = githubToken();
  if (!token) {
    return res.status(503).json({ error: { code: 'GITHUB_NOT_CONFIGURED', message: 'أضف NEX_GITHUB_TOKEN في أسرار السيرفر أولاً.' } });
  }
  try {
    const response = await fetch('https://api.github.com/user/repos?sort=updated&per_page=50&visibility=all', {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      return res.status(response.status === 401 || response.status === 403 ? 502 : 502)
        .json({ error: { code: 'GITHUB_API_ERROR', message: 'GitHub رفض الاتصال. راجع صلاحية المفتاح.' } });
    }
    const repos = await response.json();
    return res.json({
      repositories: repos.map((repo) => ({
        name: repo.full_name,
        description: repo.description,
        private: repo.private,
        defaultBranch: repo.default_branch,
        url: repo.html_url,
        permissions: { pull: Boolean(repo.permissions?.pull), push: Boolean(repo.permissions?.push) },
      })),
    });
  } catch {
    return res.status(502).json({ error: { code: 'GITHUB_UNAVAILABLE', message: 'تعذر الاتصال بـ GitHub.' } });
  }
});

agentRouter.post('/chat', requireUser, async (req, res) => {
  const message = String(req.body?.message || '').trim();
  if (!message || message.length > 12000) {
    return res.status(400).json({ error: { code: 'INVALID_MESSAGE', message: 'اكتب رسالة من 1 إلى 12000 حرف.' } });
  }
  const apiKey = process.env.NEX_AI_API_KEY;
  const model = process.env.NEX_AI_MODEL;
  if (!apiKey || !model) {
    return res.status(503).json({
      error: { code: 'AI_NOT_CONFIGURED', message: 'الوكيل جاهز برمجياً، لكن لم يتم إعداد مفتاح وموديل الذكاء الاصطناعي على السيرفر بعد.' },
    });
  }
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-12) : [];
  const messages = [
    { role: 'system', content: 'You are NEX, a careful Arabic-first AI agent. Help the user plan work involving their own GitHub repositories and Termux device. Never claim to have executed an action unless a connected tool actually did it. Ask for confirmation before destructive or sensitive operations. GitHub repository listing is available only when configured; GitHub writes and Termux execution are not yet enabled.' },
    ...history.filter((item) => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string').map(({ role, content }) => ({ role, content: content.slice(0, 12000) })),
    { role: 'user', content: message },
  ];
  try {
    const response = await fetch(`${baseUrl()}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, temperature: 0.3 }),
      signal: AbortSignal.timeout(60000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return res.status(502).json({ error: { code: 'AI_PROVIDER_ERROR', message: 'مزود الذكاء الاصطناعي رفض الطلب. راجع إعدادات المفتاح والموديل.' } });
    }
    const reply = data.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) {
      return res.status(502).json({ error: { code: 'EMPTY_AI_RESPONSE', message: 'مزود الذكاء الاصطناعي لم يرجع ردًا صالحًا.' } });
    }
    return res.json({ reply: reply.trim(), agent: 'NEX' });
  } catch {
    return res.status(502).json({ error: { code: 'AI_UNAVAILABLE', message: 'تعذر الاتصال بمزود الذكاء الاصطناعي.' } });
  }
});
