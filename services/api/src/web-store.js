import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const dataDir = process.env.NEX_DATA_DIR
  ? path.resolve(process.env.NEX_DATA_DIR)
  : path.join(here, '..', 'data');
export const uploadsDir = path.join(dataDir, 'uploads');
export const thumbsDir = path.join(dataDir, 'thumbs');
const dbFile = path.join(dataDir, 'nex-web.json');

fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(thumbsDir, { recursive: true });

const empty = () => ({
  users: [],
  sessions: [],
  videos: [],
  comments: [],
  likes: [],
  subscriptions: [],
  playlists: [],
  watchLater: [],
  history: [],
  notifications: [],
  reports: [],
});

function load() {
  try {
    return { ...empty(), ...JSON.parse(fs.readFileSync(dbFile, 'utf8')) };
  } catch {
    return empty();
  }
}

export const db = load();

export function save() {
  const tmp = `${dbFile}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, dbFile);
}

export const id = () => crypto.randomUUID();
export const now = () => new Date().toISOString();

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, expected] = String(stored).split(':');
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const wanted = Buffer.from(expected, 'hex');
  return actual.length === wanted.length && crypto.timingSafeEqual(actual, wanted);
}

const sessionHash = (token) => crypto.createHash('sha256').update(token).digest('hex');

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  db.sessions = db.sessions.filter((s) => s.expiresAt > Date.now());
  db.sessions.push({
    tokenHash: sessionHash(token),
    userId,
    expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
  });
  save();
  return token;
}

export function userFromToken(token) {
  if (!token) return null;
  const session = db.sessions.find(
    (s) => s.tokenHash === sessionHash(token) && s.expiresAt > Date.now(),
  );
  return session ? db.users.find((u) => u.id === session.userId) ?? null : null;
}

export function deleteSession(token) {
  if (!token) return;
  db.sessions = db.sessions.filter((s) => s.tokenHash !== sessionHash(token));
  save();
}

export const publicUser = (u) => ({
  id: u.id,
  username: u.username,
  email: u.email,
  displayName: u.displayName || u.username,
  bio: u.bio || '',
});

export function notify(userId, type, text, videoId = null) {
  if (!userId) return;
  db.notifications.unshift({
    id: id(), userId, type, text, videoId, read: false, createdAt: now(),
  });
  db.notifications = db.notifications.slice(0, 500);
}

export function videoView(video, viewer) {
  const owner = db.users.find((u) => u.id === video.userId);
  return {
    id: video.id,
    title: video.title,
    description: video.description,
    views: video.views,
    createdAt: video.createdAt,
    sizeBytes: video.sizeBytes,
    playbackUrl: `/media/${video.filename}`,
    thumbnailUrl: video.thumbnail ? `/thumbs/${video.thumbnail}` : null,
    channel: owner ? { id: owner.id, username: owner.username, displayName: owner.displayName || owner.username } : null,
    likeCount: db.likes.filter((l) => l.videoId === video.id).length,
    liked: viewer
      ? db.likes.some((l) => l.videoId === video.id && l.userId === viewer.id)
      : false,
    subscribed: viewer
      ? db.subscriptions.some(
          (s) => s.channelId === video.userId && s.subscriberId === viewer.id,
        )
      : false,
    subscriberCount: db.subscriptions.filter((s) => s.channelId === video.userId).length,
    category: video.category || 'عام',
    isShort: Boolean(video.isShort),
    durationSeconds: video.durationSeconds || null,
    commentCount: db.comments.filter((c) => c.videoId === video.id).length,
    saved: viewer ? db.watchLater.some((w) => w.videoId === video.id && w.userId === viewer.id) : false,
  };
}
