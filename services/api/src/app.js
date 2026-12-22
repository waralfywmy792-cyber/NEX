import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { pool, requireDatabase } from './db.js';
import { requireAuth } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { videosRouter } from './routes/videos.js';
import { channelsRouter } from './routes/channels.js';
import { searchRouter } from './routes/search.js';
import { serveMedia, serveThumb, webRouter } from './routes/web.js';
import { agentRouter } from './routes/agent.js';

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      mediaSrc: ["'self'", 'blob:'],
      connectSrc: ["'self'"],
    },
  },
}));
app.use(express.json({ limit: '32kb' }));

app.get('/health', async (_req, res) => {
  let database = 'not_configured';
  if (pool) {
    try {
      await pool.query('SELECT 1');
      database = 'ok';
    } catch {
      database = 'unavailable';
    }
  }
  res.status(database === 'unavailable' ? 503 : 200).json({
    status: database === 'unavailable' ? 'degraded' : 'ok',
    service: 'nex-api',
    web: 'ok',
    database,
  });
});

// Complete small-group web version: one server, local disk, no Postgres needed.
app.use('/api/web', webRouter);
app.use('/api/web/agent', agentRouter);
app.get('/media/:filename', serveMedia);
app.get('/thumbs/:filename', serveThumb);
app.use(express.static(publicDir, { index: 'index.html', maxAge: '1h' }));

// Existing Flutter/Postgres API, preserved as-is.
app.use('/api/v1', requireDatabase);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/videos', videosRouter);
app.use('/api/v1/channels', channelsRouter);
app.use('/api/v1/search', searchRouter);
app.get('/api/v1/account', requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id,email,username,created_at FROM users WHERE id=$1',
      [req.user.sub],
    );
    return result.rowCount
      ? res.json({ user: result.rows[0] })
      : res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'User not found.' } });
  } catch (error) {
    return next(error);
  }
});

app.use((_req, res) =>
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } }));

app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body too large' } });
  }
  if (error?.code === '23503') {
    return res.status(404).json({ error: { code: 'RESOURCE_NOT_FOUND', message: 'Referenced resource not found.' } });
  }
  console.error(error);
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error' } });
});
