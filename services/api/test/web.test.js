import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';

process.env.NEX_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nex-web-test-'));
process.env.NEX_MAX_UPLOAD_MB = '5';
const { app } = await import('../src/app.js');

async function withServer(run) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

function cookieFrom(response) {
  return response.headers.get('set-cookie').split(';')[0];
}

async function json(base, pathName, { cookie, method = 'GET', body } = {}) {
  const response = await fetch(`${base}${pathName}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { response, data: await response.json() };
}

const fakeMp4 = Buffer.concat([
  Buffer.from([0, 0, 0, 24]),
  Buffer.from('ftypisom'),
  Buffer.alloc(4096, 7),
]);

test('complete small-group NEX flow works end to end', async () => {
  await withServer(async (base) => {
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    assert.match(await home.text(), /NEX/);

    const ownerReg = await json(base, '/api/web/auth/register', {
      method: 'POST',
      body: { username: 'sabir', email: 'sabir@example.com', password: 'password-123' },
    });
    assert.equal(ownerReg.response.status, 201);
    const ownerCookie = cookieFrom(ownerReg.response);
    assert.match(ownerReg.response.headers.get('set-cookie'), /HttpOnly/);

    const friendReg = await json(base, '/api/web/auth/register', {
      method: 'POST',
      body: { username: 'friend', email: 'friend@example.com', password: 'password-456' },
    });
    const friendCookie = cookieFrom(friendReg.response);

    const badLogin = await json(base, '/api/web/auth/login', {
      method: 'POST',
      body: { email: 'sabir@example.com', password: 'wrong-password' },
    });
    assert.equal(badLogin.response.status, 401);

    const query = new URLSearchParams({
      title: 'أول فيديو على NEX', description: 'تجربة حقيقية', category: 'ترفيه',
      duration: '12', vertical: '1', isShort: '1',
    });
    const upload = await fetch(`${base}/api/web/videos?${query}`, {
      method: 'POST',
      headers: { Cookie: ownerCookie, 'Content-Type': 'video/mp4' },
      body: fakeMp4,
    });
    assert.equal(upload.status, 201);
    const { item: video } = await upload.json();
    assert.equal(video.isShort, true);
    assert.equal(video.channel.username, 'sabir');

    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
    const thumb = await fetch(`${base}/api/web/videos/${video.id}/thumbnail`, {
      method: 'POST',
      headers: { Cookie: ownerCookie, 'Content-Type': 'image/jpeg' },
      body: jpeg,
    });
    assert.equal(thumb.status, 200);

    const feed = await json(base, '/api/web/videos?q=' + encodeURIComponent('أول'));
    assert.equal(feed.data.items.length, 1);
    const byCategory = await json(base, '/api/web/videos?category=' + encodeURIComponent('ترفيه'));
    assert.equal(byCategory.data.items.length, 1);
    const shorts = await json(base, '/api/web/videos?shorts=1');
    assert.equal(shorts.data.items.length, 1);

    const range = await fetch(`${base}${video.playbackUrl}`, {
      headers: { Range: 'bytes=10-109' },
    });
    assert.equal(range.status, 206);
    assert.equal(range.headers.get('content-range'), `bytes 10-109/${fakeMp4.length}`);
    assert.equal((await range.arrayBuffer()).byteLength, 100);

    const watch = await json(base, `/api/web/videos/${video.id}`, { cookie: friendCookie });
    assert.equal(watch.data.item.views, 1);

    const like = await json(base, `/api/web/videos/${video.id}/like`, {
      cookie: friendCookie, method: 'POST',
    });
    assert.deepEqual(like.data, { liked: true, likeCount: 1 });

    const comment = await json(base, `/api/web/videos/${video.id}/comments`, {
      cookie: friendCookie, method: 'POST', body: { body: 'جامد يا صابر' },
    });
    assert.equal(comment.response.status, 201);

    const subscribe = await json(base, `/api/web/channels/${video.channel.id}/subscribe`, {
      cookie: friendCookie, method: 'POST',
    });
    assert.deepEqual(subscribe.data, { subscribed: true, subscriberCount: 1 });

    const channel = await json(base, '/api/web/channels/sabir', { cookie: friendCookie });
    assert.equal(channel.data.videos.length, 1);
    assert.equal(channel.data.channel.subscribed, true);

    const subsFeed = await json(base, '/api/web/subscriptions/feed', { cookie: friendCookie });
    assert.equal(subsFeed.data.videos.length, 1);

    const saveLater = await json(base, `/api/web/videos/${video.id}/watch-later`, {
      cookie: friendCookie, method: 'POST',
    });
    assert.equal(saveLater.data.saved, true);

    const playlist = await json(base, '/api/web/playlists', {
      cookie: friendCookie, method: 'POST', body: { title: 'المفضلة' },
    });
    const added = await json(base, `/api/web/playlists/${playlist.data.playlist.id}/videos`, {
      cookie: friendCookie, method: 'POST', body: { videoId: video.id },
    });
    assert.equal(added.data.added, true);

    const library = await json(base, '/api/web/library', { cookie: friendCookie });
    assert.equal(library.data.watchLater.length, 1);
    assert.equal(library.data.history.length, 1);
    assert.equal(library.data.liked.length, 1);
    assert.equal(library.data.playlists[0].videos.length, 1);

    const notes = await json(base, '/api/web/notifications', { cookie: ownerCookie });
    assert.ok(notes.data.unread >= 3);

    const report = await json(base, `/api/web/videos/${video.id}/report`, {
      cookie: friendCookie, method: 'POST', body: { reason: 'بلاغ تجريبي' },
    });
    assert.equal(report.response.status, 201);

    const studio = await json(base, '/api/web/studio', { cookie: ownerCookie });
    assert.equal(studio.data.stats.videos, 1);
    assert.equal(studio.data.stats.views, 1);
    assert.equal(studio.data.stats.subscribers, 1);
    assert.equal(studio.data.stats.openReports, 1);

    const profile = await json(base, '/api/web/auth/me', {
      cookie: ownerCookie, method: 'PATCH',
      body: { displayName: 'قناة صابر', bio: 'أهلاً بيكم' },
    });
    assert.equal(profile.data.user.displayName, 'قناة صابر');

    const forbiddenDelete = await json(base, `/api/web/videos/${video.id}`, {
      cookie: friendCookie, method: 'DELETE',
    });
    assert.equal(forbiddenDelete.response.status, 403);

    const rejected = await fetch(`${base}/api/web/videos?title=bad`, {
      method: 'POST',
      headers: { Cookie: ownerCookie, 'Content-Type': 'video/mp4' },
      body: Buffer.from('not a video'),
    });
    assert.equal(rejected.status, 415);

    const deleted = await json(base, `/api/web/videos/${video.id}`, {
      cookie: ownerCookie, method: 'DELETE',
    });
    assert.equal(deleted.data.ok, true);
    const gone = await json(base, `/api/web/videos/${video.id}`);
    assert.equal(gone.response.status, 404);
  });
});
