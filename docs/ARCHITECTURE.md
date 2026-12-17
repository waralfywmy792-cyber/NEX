# NEX architecture
NEX is an original Android/iOS video-sharing product. This repository implements its own code and design; it does not contain YouTube proprietary source code or use YouTube branding.

## Target system
- Flutter client for Android and iOS.
- Node.js API for accounts, channels, videos, search, comments, subscriptions, and moderation.
- Relational database for durable metadata and relationships.
- Object storage for originals and transcoded media.
- Background workers for media probing, transcoding, thumbnails, and moderation queues.
- HLS/DASH playback delivered through a CDN.

## Upload lifecycle
The target flow is: authenticated client requests an upload session; API issues short-lived storage credentials; client uploads directly to object storage; a worker probes and transcodes the source; thumbnails and streaming manifests are generated; API marks the video ready; CDN delivers playback. Large media must not pass through the ordinary API process.

## Security requirements
Hash passwords with a modern password hashing algorithm. Keep secrets in server-side secret storage, never in the app or Git. Enforce authorization, rate limits, file size/type limits, abuse reporting, moderation, signed URLs, and account privacy/deletion workflows.

## Current boundary
The first scaffold uses in-memory sample records. It does not yet include durable accounts, authentication, real media uploads, transcoding, CDN, production moderation, or monetization. It is not production-ready.
