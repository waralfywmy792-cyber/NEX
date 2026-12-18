import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { aiRouter } from './routes/ai.js';

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
    },
  },
}));
app.use(express.json({ limit: '400kb' }));
app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'nex-ai' }));
app.use('/api/ai', aiRouter);
app.use(express.static(publicDir, { index: 'index.html', maxAge: '1h' }));
app.use((_req, res) => res.status(404).json({
  error: { code: 'NOT_FOUND', message: 'المسار غير موجود.' },
}));
app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'حجم الطلب أكبر من المسموح.' } });
  }
  console.error(error);
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'حدث خطأ غير متوقع.' } });
});
