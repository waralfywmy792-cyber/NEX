# NEX

NEX is an original video-sharing product inspired by the core product patterns of
YouTube. It does not use YouTube's proprietary source code, branding, or APIs.

## Current version: complete features for a small group

The web version is feature-complete for a trial by **2–5 people**, not for
millions. One Node.js server serves the Arabic mobile web interface, stores
metadata in a local JSON file, and stores uploaded videos and thumbnails on
local disk. There is no CDN, transcoding farm, or horizontal scaling.

Working now:

- Accounts and channels, hashed passwords, HttpOnly sessions, profile settings,
  and password change
- Real MP4/WebM/MOV upload from a phone browser (100 MB by default), automatic
  thumbnail capture in the browser, and HTTP range playback
- Home feed, categories, and search
- Watch page, channel page, subscriptions and subscriptions feed
- Likes, comments, notifications, reports, and owner-only edit/delete
- Playlists, Watch Later, liked videos, and watch history
- Vertical Shorts feed with scroll snapping
- Creator studio with video, view, like, comment, subscriber, and report counts

Not in this batch, explicitly planned next:

- Live streaming
- Ads, monetization, and creator payouts
- Transcoding to multiple qualities, HLS/DASH, and CDN delivery
- Recommendation ranking beyond newest/related videos
- Email confirmation, password recovery, and a full moderation console

## Run the web version

Requirements: Node.js 20+.

```sh
cd services/api
npm install
npm test
npm start
```

Open <http://localhost:4000>. Data is stored in `services/api/data/` by
default. Set `NEX_DATA_DIR` to a persistent disk in deployment, and
`NEX_MAX_UPLOAD_MB` to change the upload limit.

With Docker:

```sh
docker compose up --build api
```

The Compose volume `nex-data` keeps accounts and videos across restarts.
Publish that one service behind HTTPS (for example on Railway with a persistent
volume mounted at `/data`) and share its URL with the 2–5 trial users.

## Structure

- `services/api/public` — Arabic mobile web interface
- `services/api/src/routes/web.js` — small-group web API, upload, and streaming
- `services/api/src/web-store.js` — local JSON store and sessions
- `apps/mobile` — existing Flutter Android/iOS client
- `services/api/src/routes/{auth,videos,channels,search}.js` — existing
  Flutter/Postgres API, preserved
- `docs` — architecture and local setup

See `docs/DEVELOPMENT.md` for setup and `docs/ARCHITECTURE.md` for the
long-term system design.
