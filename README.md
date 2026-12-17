# NEX

NEX is an original video-sharing product inspired by the core product patterns of
YouTube. It does not use YouTube's proprietary source code, branding, or APIs.

## Current scope

The Arabic web app and API are built for a **small private trial (2–5 people)**,
not a public launch or millions of users. One Node.js server stores metadata in
a local JSON file and videos on a persistent local disk. It has no CDN,
transcoding farm, or horizontal scaling.

### Web features

- Account registration/login, password hashing, HttpOnly sessions, profile settings, and password change
- MP4/WebM/MOV upload (100 MB by default), thumbnail upload, and HTTP range playback
- Home feed, categories, and search
- Watch page, channel page, subscriptions and subscriptions feed
- Likes, comments, notifications, reports, and owner-only edit/delete
- Playlists, Watch Later, liked videos, and watch history
- Vertical Shorts feed with scroll snapping
- Creator studio with video, view, like, comment, subscriber, and report counts

### Native Android/iOS app

The Flutter app now connects to the same web API and supports:
- Live video feed, category filtering, and search
- Account registration and login
- Selecting a video from the phone and uploading it to NEX
- Native video playback

The repository's CI generates Android/iOS platform scaffolding and checks release builds.
The iOS build is unsigned; publishing to the App Store requires Apple signing and
developer account setup. A real device needs the deployed NEX HTTPS address passed
as `--dart-define=NEX_API_BASE_URL=https://your-domain.example`. The default
`http://10.0.2.2:4000` is only for an Android emulator talking to a local server.

## Not ready for public production

- Live streaming
- Ads, monetization, and creator payouts
- Transcoding to multiple qualities, HLS/DASH, and CDN delivery
- Recommendation ranking beyond newest/related videos
- Email confirmation, password recovery, and a full moderation console
- Production-grade distributed database/storage, backups, observability, and abuse protection

Do not expose the small-group JSON-file server directly to the public internet
without HTTPS, persistent storage, backups, upload limits, monitoring, and a
production database/object-storage migration.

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

## Run the Flutter app

Requirements: Flutter stable and Android SDK (for Android).

```sh
cd apps/mobile
flutter create . --platforms=android,ios --project-name=nex_mobile
flutter pub get
flutter run --dart-define=NEX_API_BASE_URL=http://10.0.2.2:4000
```

For a physical phone, replace the URL with the server's reachable HTTPS address.
For Android release builds, run `flutter build apk --release` after configuring
the same API URL with `--dart-define`.

## Structure

- `services/api/public` — Arabic mobile-friendly web interface
- `services/api/src/routes/web.js` — small-group web API, upload, and streaming
- `services/api/src/web-store.js` — local JSON store and sessions
- `apps/mobile` — Flutter Android/iOS client
- `services/api/src/routes/{auth,videos,channels,search}.js` — PostgreSQL API
- `docs` — architecture and development notes
