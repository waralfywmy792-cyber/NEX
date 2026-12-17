import { Router } from 'express';
import { videos } from '../data/videos.js';

export const videosRouter = Router();

videosRouter.get('/', (req, res) => {
  const parsed = Number.parseInt(req.query.limit ?? '20', 10);
  const limit = Math.min(Math.max(Number.isNaN(parsed) ? 20 : parsed, 1), 50);
  res.json({
    items: videos.slice(0, limit),
    page: { limit, nextCursor: null }
  });
});

videosRouter.get('/:id', (req, res) => {
  const video = videos.find((item) => item.id === req.params.id);
  if (!video) {
    return res.status(404).json({
      error: { code: 'VIDEO_NOT_FOUND', message: 'Video not found' }
    });
  }
  return res.json({ item: video });
});
