import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import {
  createSession, db, deleteSession, hashPassword, id, notify, now, publicUser,
  save, thumbsDir, uploadsDir, userFromToken, verifyPassword, videoView,
} from '../web-store.js';

export const webRouter = Router();
export const maxUploadBytes =
  Math.max(1, Number(process.env.NEX_MAX_UPLOAD_MB || 100)) * 1024 * 1024;
const categories = ['عام', 'ترفيه', 'تعليم', 'تقنية', 'رياضة', 'موسيقى', 'ألعاب', 'أخبار'];
const authAttempts = new Map();

const fail = (res, status, code, message) =>
  res.status(status).json({ error: { code, message } });

function cookieToken(req) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === 'nex_session') return decodeURIComponent(rest.join('='));
  }
  return null;
}

function currentUser(req) {
  return userFromToken(cookieToken(req));
}

function requireUser(req, res, next) {
  req.user = currentUser(req);
  if (!req.user) return fail(res, 401, 'UNAUTHORIZED', 'سجل دخولك الأول.');
  return next();
}

function setSessionCookie(req, res, token) {
  const secure =
    req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
  res.setHeader(
    'Set-Cookie',
    `nex_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${secure ? '; Secure' : ''}`,
  );
}

function rateLimited(req) {
  const key = req.ip || 'local';
  const hits = (authAttempts.get(key) || []).filter((t) => Date.now() - t < 15 * 60 * 1000);
  hits.push(Date.now());
  authAttempts.set(key, hits);
  return hits.length > 30;
}

webRouter.post('/auth/register', (req, res) => {
  if (rateLimited(req)) return fail(res, 429, 'RATE_LIMITED', 'حاول تاني بعد شوية.');
  const username = String(req.body?.username || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!/^[\p{L}\p{N}_.-]{3,30}$/u.test(username)) {
    return fail(res, 400, 'INVALID_USERNAME', 'اسم المستخدم من 3 لـ30 حرف أو رقم.');
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return fail(res, 400, 'INVALID_EMAIL', 'اكتب بريد إلكتروني صحيح.');
  }
  if (password.length < 8 || password.length > 128) {
    return fail(res, 400, 'INVALID_PASSWORD', 'كلمة السر 8 حروف على الأقل.');
  }
  if (db.users.some((u) => u.email === email || u.username.toLowerCase() === username.toLowerCase())) {
    return fail(res, 409, 'ACCOUNT_EXISTS', 'البريد أو اسم المستخدم مستخدم قبل كده.');
  }
  const user = {
    id: id(), username, email, displayName: username, bio: '',
    passwordHash: hashPassword(password), createdAt: now(),
  };
  db.users.push(user);
  const token = createSession(user.id);
  setSessionCookie(req, res, token);
  return res.status(201).json({ user: publicUser(user) });
});

webRouter.post('/auth/login', (req, res) => {
  if (rateLimited(req)) return fail(res, 429, 'RATE_LIMITED', 'حاول تاني بعد شوية.');
  const email = String(req.body?.email || '').trim().toLowerCase();
  const user = db.users.find((u) => u.email === email);
  if (!user || !verifyPassword(String(req.body?.password || ''), user.passwordHash)) {
    return fail(res, 401, 'INVALID_CREDENTIALS', 'البريد أو كلمة السر غلط.');
  }
  setSessionCookie(req, res, createSession(user.id));
  return res.json({ user: publicUser(user) });
});

webRouter.post('/auth/logout', (req, res) => {
  deleteSession(cookieToken(req));
  res.setHeader('Set-Cookie', 'nex_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  return res.json({ ok: true });
});

webRouter.get('/auth/me', (req, res) => {
  const user = currentUser(req);
  return res.json({ user: user ? publicUser(user) : null, categories, maxUploadBytes });
});

webRouter.patch('/auth/me', requireUser, (req, res) => {
  const displayName = String(req.body?.displayName || '').trim();
  const bio = String(req.body?.bio || '').trim();
  if (displayName.length < 1 || displayName.length > 50 || bio.length > 500) {
    return fail(res, 400, 'INVALID_PROFILE', 'الاسم لحد 50 حرف والوصف لحد 500 حرف.');
  }
  req.user.displayName = displayName;
  req.user.bio = bio;
  save();
  return res.json({ user: publicUser(req.user) });
});

webRouter.post('/auth/change-password', requireUser, (req, res) => {
  const current = String(req.body?.currentPassword || '');
  const next = String(req.body?.newPassword || '');
  if (!verifyPassword(current, req.user.passwordHash)) {
    return fail(res, 401, 'INVALID_CREDENTIALS', 'كلمة السر الحالية غلط.');
  }
  if (next.length < 8 || next.length > 128) {
    return fail(res, 400, 'INVALID_PASSWORD', 'كلمة السر الجديدة 8 حروف على الأقل.');
  }
  req.user.passwordHash = hashPassword(next);
  db.sessions = db.sessions.filter((s) => s.userId !== req.user.id);
  setSessionCookie(req, res, createSession(req.user.id));
  return res.json({ ok: true });
});

function sortedVideos() {
  return [...db.videos].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

webRouter.get('/videos', (req, res) => {
  const viewer = currentUser(req);
  const q = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim();
  const shorts = req.query.shorts;
  let items = sortedVideos();
  if (q) {
    items = items.filter((v) => {
      const owner = db.users.find((u) => u.id === v.userId);
      return [v.title, v.description, v.category, owner?.username, owner?.displayName]
        .join(' ').toLowerCase().includes(q);
    });
  }
  if (category && category !== 'الكل') items = items.filter((v) => v.category === category);
  if (shorts === '1') items = items.filter((v) => v.isShort);
  if (shorts === '0') items = items.filter((v) => !v.isShort);
  return res.json({ items: items.slice(0, 100).map((v) => videoView(v, viewer)) });
});

webRouter.get('/videos/:videoId', (req, res) => {
  const viewer = currentUser(req);
  const video = db.videos.find((v) => v.id === req.params.videoId);
  if (!video) return fail(res, 404, 'VIDEO_NOT_FOUND', 'الفيديو مش موجود.');
  video.views += 1;
  if (viewer) {
    db.history = db.history.filter(
      (h) => !(h.userId === viewer.id && h.videoId === video.id),
    );
    db.history.unshift({ id: id(), userId: viewer.id, videoId: video.id, watchedAt: now() });
    db.history = db.history.slice(0, 500);
  }
  save();
  const comments = db.comments
    .filter((c) => c.videoId === video.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((c) => {
      const author = db.users.find((u) => u.id === c.userId);
      return {
        id: c.id, body: c.body, createdAt: c.createdAt,
        author: author ? { username: author.username, displayName: author.displayName } : null,
      };
    });
  const related = sortedVideos()
    .filter((v) => v.id !== video.id)
    .slice(0, 12)
    .map((v) => videoView(v, viewer));
  return res.json({ item: videoView(video, viewer), comments, related });
});

function streamToFile(req, destination, limit) {
  return new Promise((resolve, reject) => {
    const out = fs.createWriteStream(destination, { flags: 'wx' });
    let size = 0;
    let settled = false;
    const done = (error) => {
      if (settled) return;
      settled = true;
      if (error) {
        out.destroy();
        fs.rm(destination, { force: true }, () => reject(error));
      } else {
        out.end(() => resolve(size));
      }
    };
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        const error = new Error('الملف أكبر من الحد المسموح.');
        error.status = 413;
        req.destroy();
        done(error);
        return;
      }
      if (!out.write(chunk)) {
        req.pause();
        out.once('drain', () => req.resume());
      }
    });
    req.on('end', () => done());
    req.on('error', done);
    out.on('error', done);
  });
}

function videoKind(file) {
  const fd = fs.openSync(file, 'r');
  const head = Buffer.alloc(16);
  fs.readSync(fd, head, 0, 16, 0);
  fs.closeSync(fd);
  if (head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'webm';
  if (head.subarray(4, 8).toString() === 'ftyp') {
    const brand = head.subarray(8, 12).toString();
    return brand.startsWith('qt') ? 'mov' : 'mp4';
  }
  return null;
}

webRouter.post('/videos', requireUser, async (req, res) => {
  const title = String(req.query.title || '').trim();
  const description = String(req.query.description || '').trim();
  const category = categories.includes(String(req.query.category)) ? String(req.query.category) : 'عام';
  const durationSeconds = Math.max(0, Math.round(Number(req.query.duration) || 0)) || null;
  const isShort = req.query.isShort === '1' || (durationSeconds !== null && durationSeconds <= 60 && req.query.vertical === '1');
  if (!title || title.length > 120 || description.length > 5000) {
    req.resume();
    return fail(res, 400, 'INVALID_VIDEO', 'العنوان مطلوب ولحد 120 حرف.');
  }
  const temp = path.join(uploadsDir, `.upload-${crypto.randomUUID()}`);
  try {
    const sizeBytes = await streamToFile(req, temp, maxUploadBytes);
    const kind = sizeBytes ? videoKind(temp) : null;
    if (!kind) {
      fs.rmSync(temp, { force: true });
      return fail(res, 415, 'UNSUPPORTED_VIDEO', 'ارفع فيديو MP4 أو WebM أو MOV.');
    }
    const videoId = id();
    const filename = `${videoId}.${kind}`;
    fs.renameSync(temp, path.join(uploadsDir, filename));
    const video = {
      id: videoId, userId: req.user.id, title, description, category,
      filename, thumbnail: null, sizeBytes, views: 0, isShort,
      durationSeconds, createdAt: now(),
    };
    db.videos.push(video);
    for (const sub of db.subscriptions.filter((s) => s.channelId === req.user.id)) {
      notify(sub.subscriberId, 'video', `${req.user.displayName} نشر فيديو جديد: ${title}`, videoId);
    }
    save();
    return res.status(201).json({ item: videoView(video, req.user) });
  } catch (error) {
    return fail(res, error.status || 500, 'UPLOAD_FAILED', error.message || 'الرفع فشل.');
  }
});

webRouter.post('/videos/:videoId/thumbnail', requireUser, async (req, res) => {
  const video = db.videos.find((v) => v.id === req.params.videoId);
  if (!video) { req.resume(); return fail(res, 404, 'VIDEO_NOT_FOUND', 'الفيديو مش موجود.'); }
  if (video.userId !== req.user.id) { req.resume(); return fail(res, 403, 'FORBIDDEN', 'ده مش فيديوك.'); }
  const temp = path.join(thumbsDir, `.thumb-${crypto.randomUUID()}`);
  try {
    await streamToFile(req, temp, 2 * 1024 * 1024);
    const head = fs.readFileSync(temp).subarray(0, 8);
    const jpeg = head[0] === 0xff && head[1] === 0xd8;
    const png = head.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    if (!jpeg && !png) {
      fs.rmSync(temp, { force: true });
      return fail(res, 415, 'UNSUPPORTED_IMAGE', 'الصورة المصغرة لازم JPG أو PNG.');
    }
    const filename = `${video.id}.${jpeg ? 'jpg' : 'png'}`;
    fs.renameSync(temp, path.join(thumbsDir, filename));
    video.thumbnail = filename;
    save();
    return res.json({ item: videoView(video, req.user) });
  } catch (error) {
    return fail(res, error.status || 500, 'UPLOAD_FAILED', error.message || 'رفع الصورة فشل.');
  }
});

webRouter.delete('/videos/:videoId', requireUser, (req, res) => {
  const video = db.videos.find((v) => v.id === req.params.videoId);
  if (!video) return fail(res, 404, 'VIDEO_NOT_FOUND', 'الفيديو مش موجود.');
  if (video.userId !== req.user.id) return fail(res, 403, 'FORBIDDEN', 'تقدر تحذف فيديوهاتك بس.');
  fs.rmSync(path.join(uploadsDir, video.filename), { force: true });
  if (video.thumbnail) fs.rmSync(path.join(thumbsDir, video.thumbnail), { force: true });
  db.videos = db.videos.filter((v) => v.id !== video.id);
  db.comments = db.comments.filter((c) => c.videoId !== video.id);
  db.likes = db.likes.filter((l) => l.videoId !== video.id);
  db.watchLater = db.watchLater.filter((w) => w.videoId !== video.id);
  db.history = db.history.filter((h) => h.videoId !== video.id);
  for (const playlist of db.playlists) {
    playlist.videoIds = playlist.videoIds.filter((videoId) => videoId !== video.id);
  }
  save();
  return res.json({ ok: true });
});

webRouter.patch('/videos/:videoId', requireUser, (req, res) => {
  const video = db.videos.find((v) => v.id === req.params.videoId);
  if (!video) return fail(res, 404, 'VIDEO_NOT_FOUND', 'الفيديو مش موجود.');
  if (video.userId !== req.user.id) return fail(res, 403, 'FORBIDDEN', 'ده مش فيديوك.');
  const title = String(req.body?.title || '').trim();
  const description = String(req.body?.description || '').trim();
  if (!title || title.length > 120 || description.length > 5000) {
    return fail(res, 400, 'INVALID_VIDEO', 'العنوان مطلوب ولحد 120 حرف.');
  }
  video.title = title;
  video.description = description;
  if (categories.includes(req.body?.category)) video.category = req.body.category;
  save();
  return res.json({ item: videoView(video, req.user) });
});

webRouter.post('/videos/:videoId/like', requireUser, (req, res) => {
  const video = db.videos.find((v) => v.id === req.params.videoId);
  if (!video) return fail(res, 404, 'VIDEO_NOT_FOUND', 'الفيديو مش موجود.');
  const existing = db.likes.find((l) => l.videoId === video.id && l.userId === req.user.id);
  if (existing) {
    db.likes = db.likes.filter((l) => l !== existing);
  } else {
    db.likes.push({ userId: req.user.id, videoId: video.id, createdAt: now() });
    if (video.userId !== req.user.id) {
      notify(video.userId, 'like', `${req.user.displayName} عمل لايك على «${video.title}»`, video.id);
    }
  }
  save();
  return res.json({ liked: !existing, likeCount: db.likes.filter((l) => l.videoId === video.id).length });
});

webRouter.post('/videos/:videoId/comments', requireUser, (req, res) => {
  const video = db.videos.find((v) => v.id === req.params.videoId);
  if (!video) return fail(res, 404, 'VIDEO_NOT_FOUND', 'الفيديو مش موجود.');
  const body = String(req.body?.body || '').trim();
  if (!body || body.length > 2000) return fail(res, 400, 'INVALID_COMMENT', 'التعليق من حرف لـ2000 حرف.');
  const comment = { id: id(), videoId: video.id, userId: req.user.id, body, createdAt: now() };
  db.comments.push(comment);
  if (video.userId !== req.user.id) {
    notify(video.userId, 'comment', `${req.user.displayName} علّق على «${video.title}»`, video.id);
  }
  save();
  return res.status(201).json({
    comment: {
      id: comment.id, body, createdAt: comment.createdAt,
      author: { username: req.user.username, displayName: req.user.displayName },
    },
  });
});

webRouter.post('/videos/:videoId/report', requireUser, (req, res) => {
  const video = db.videos.find((v) => v.id === req.params.videoId);
  if (!video) return fail(res, 404, 'VIDEO_NOT_FOUND', 'الفيديو مش موجود.');
  const reason = String(req.body?.reason || '').trim();
  if (!reason || reason.length > 500) return fail(res, 400, 'INVALID_REPORT', 'اكتب سبب البلاغ.');
  db.reports.push({
    id: id(), videoId: video.id, userId: req.user.id, reason,
    status: 'open', createdAt: now(),
  });
  save();
  return res.status(201).json({ ok: true });
});

webRouter.post('/videos/:videoId/watch-later', requireUser, (req, res) => {
  const video = db.videos.find((v) => v.id === req.params.videoId);
  if (!video) return fail(res, 404, 'VIDEO_NOT_FOUND', 'الفيديو مش موجود.');
  const existing = db.watchLater.find((w) => w.videoId === video.id && w.userId === req.user.id);
  if (existing) db.watchLater = db.watchLater.filter((w) => w !== existing);
  else db.watchLater.push({ userId: req.user.id, videoId: video.id, createdAt: now() });
  save();
  return res.json({ saved: !existing });
});

webRouter.get('/channels/:username', (req, res) => {
  const viewer = currentUser(req);
  const channel = db.users.find(
    (u) => u.username.toLowerCase() === req.params.username.toLowerCase(),
  );
  if (!channel) return fail(res, 404, 'CHANNEL_NOT_FOUND', 'القناة مش موجودة.');
  const videos = sortedVideos().filter((v) => v.userId === channel.id);
  return res.json({
    channel: {
      id: channel.id, username: channel.username, displayName: channel.displayName,
      bio: channel.bio || '', createdAt: channel.createdAt,
      subscriberCount: db.subscriptions.filter((s) => s.channelId === channel.id).length,
      subscribed: viewer
        ? db.subscriptions.some((s) => s.channelId === channel.id && s.subscriberId === viewer.id)
        : false,
      isMine: viewer?.id === channel.id,
    },
    videos: videos.map((v) => videoView(v, viewer)),
  });
});

webRouter.post('/channels/:userId/subscribe', requireUser, (req, res) => {
  const channel = db.users.find((u) => u.id === req.params.userId);
  if (!channel) return fail(res, 404, 'CHANNEL_NOT_FOUND', 'القناة مش موجودة.');
  if (channel.id === req.user.id) return fail(res, 400, 'INVALID_SUBSCRIPTION', 'ما تقدرش تشترك في قناتك.');
  const existing = db.subscriptions.find(
    (s) => s.channelId === channel.id && s.subscriberId === req.user.id,
  );
  if (existing) {
    db.subscriptions = db.subscriptions.filter((s) => s !== existing);
  } else {
    db.subscriptions.push({ subscriberId: req.user.id, channelId: channel.id, createdAt: now() });
    notify(channel.id, 'subscription', `${req.user.displayName} اشترك في قناتك`, null);
  }
  save();
  return res.json({
    subscribed: !existing,
    subscriberCount: db.subscriptions.filter((s) => s.channelId === channel.id).length,
  });
});

function playlistView(playlist, viewer) {
  return {
    id: playlist.id, title: playlist.title, createdAt: playlist.createdAt,
    videos: playlist.videoIds
      .map((videoId) => db.videos.find((v) => v.id === videoId))
      .filter(Boolean)
      .map((v) => videoView(v, viewer)),
  };
}

webRouter.get('/library', requireUser, (req, res) => {
  const byIds = (rows) => rows
    .map((row) => db.videos.find((v) => v.id === row.videoId))
    .filter(Boolean)
    .map((v) => videoView(v, req.user));
  return res.json({
    watchLater: byIds(db.watchLater.filter((w) => w.userId === req.user.id)),
    history: byIds(db.history.filter((h) => h.userId === req.user.id)),
    liked: byIds(db.likes.filter((l) => l.userId === req.user.id)),
    playlists: db.playlists
      .filter((p) => p.userId === req.user.id)
      .map((p) => playlistView(p, req.user)),
  });
});

webRouter.delete('/library/history', requireUser, (req, res) => {
  db.history = db.history.filter((h) => h.userId !== req.user.id);
  save();
  return res.json({ ok: true });
});

webRouter.post('/playlists', requireUser, (req, res) => {
  const title = String(req.body?.title || '').trim();
  if (!title || title.length > 80) return fail(res, 400, 'INVALID_PLAYLIST', 'اسم القائمة مطلوب ولحد 80 حرف.');
  const playlist = { id: id(), userId: req.user.id, title, videoIds: [], createdAt: now() };
  db.playlists.push(playlist);
  save();
  return res.status(201).json({ playlist: playlistView(playlist, req.user) });
});

webRouter.post('/playlists/:playlistId/videos', requireUser, (req, res) => {
  const playlist = db.playlists.find((p) => p.id === req.params.playlistId && p.userId === req.user.id);
  const video = db.videos.find((v) => v.id === req.body?.videoId);
  if (!playlist || !video) return fail(res, 404, 'NOT_FOUND', 'القائمة أو الفيديو مش موجود.');
  const added = !playlist.videoIds.includes(video.id);
  if (added) playlist.videoIds.push(video.id);
  else playlist.videoIds = playlist.videoIds.filter((videoId) => videoId !== video.id);
  save();
  return res.json({ added, playlist: playlistView(playlist, req.user) });
});

webRouter.delete('/playlists/:playlistId', requireUser, (req, res) => {
  const before = db.playlists.length;
  db.playlists = db.playlists.filter(
    (p) => !(p.id === req.params.playlistId && p.userId === req.user.id),
  );
  if (db.playlists.length === before) return fail(res, 404, 'NOT_FOUND', 'القائمة مش موجودة.');
  save();
  return res.json({ ok: true });
});

webRouter.get('/subscriptions/feed', requireUser, (req, res) => {
  const channelIds = db.subscriptions
    .filter((s) => s.subscriberId === req.user.id)
    .map((s) => s.channelId);
  const channels = channelIds
    .map((channelId) => db.users.find((u) => u.id === channelId))
    .filter(Boolean)
    .map((u) => ({ id: u.id, username: u.username, displayName: u.displayName }));
  const videos = sortedVideos()
    .filter((v) => channelIds.includes(v.userId))
    .map((v) => videoView(v, req.user));
  return res.json({ channels, videos });
});

webRouter.get('/notifications', requireUser, (req, res) => {
  const items = db.notifications.filter((n) => n.userId === req.user.id).slice(0, 100);
  return res.json({ items, unread: items.filter((n) => !n.read).length });
});

webRouter.post('/notifications/read', requireUser, (req, res) => {
  for (const item of db.notifications) {
    if (item.userId === req.user.id) item.read = true;
  }
  save();
  return res.json({ ok: true });
});

webRouter.get('/studio', requireUser, (req, res) => {
  const videos = sortedVideos().filter((v) => v.userId === req.user.id);
  const reports = db.reports.filter((r) => videos.some((v) => v.id === r.videoId));
  return res.json({
    stats: {
      videos: videos.length,
      views: videos.reduce((sum, v) => sum + v.views, 0),
      likes: db.likes.filter((l) => videos.some((v) => v.id === l.videoId)).length,
      comments: db.comments.filter((c) => videos.some((v) => v.id === c.videoId)).length,
      subscribers: db.subscriptions.filter((s) => s.channelId === req.user.id).length,
      openReports: reports.filter((r) => r.status === 'open').length,
    },
    videos: videos.map((v) => videoView(v, req.user)),
    reports,
  });
});

const mediaTypes = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime' };

export function serveMedia(req, res) {
  const filename = path.basename(req.params.filename);
  const file = path.join(uploadsDir, filename);
  if (!fs.existsSync(file)) return fail(res, 404, 'MEDIA_NOT_FOUND', 'الملف مش موجود.');
  const size = fs.statSync(file).size;
  const type = mediaTypes[path.extname(filename)] || 'application/octet-stream';
  const range = req.headers.range;
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', type);
  if (!range) {
    res.setHeader('Content-Length', size);
    return fs.createReadStream(file).pipe(res);
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match) return fail(res, 416, 'INVALID_RANGE', 'نطاق التشغيل غلط.');
  let start = match[1] ? Number(match[1]) : 0;
  let end = match[2] ? Number(match[2]) : size - 1;
  if (!match[1] && match[2]) {
    start = Math.max(0, size - Number(match[2]));
    end = size - 1;
  }
  if (start > end || start >= size) {
    res.setHeader('Content-Range', `bytes */${size}`);
    return fail(res, 416, 'INVALID_RANGE', 'نطاق التشغيل غلط.');
  }
  end = Math.min(end, size - 1);
  res.status(206);
  res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
  res.setHeader('Content-Length', end - start + 1);
  return fs.createReadStream(file, { start, end }).pipe(res);
}

export function serveThumb(req, res) {
  const filename = path.basename(req.params.filename);
  const file = path.join(thumbsDir, filename);
  if (!fs.existsSync(file)) return fail(res, 404, 'MEDIA_NOT_FOUND', 'الصورة مش موجودة.');
  res.setHeader('Content-Type', filename.endsWith('.png') ? 'image/png' : 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return fs.createReadStream(file).pipe(res);
}
