# NEX

NEX is a cross-platform video-sharing app for Android and iOS, inspired by the core product patterns of YouTube. This repository contains an original implementation; it does not use YouTube's proprietary source code, branding, or APIs.

## Project status

Foundation scaffold in progress. The current backend is a local-development API with in-memory sample data. It is not production-ready and does not yet provide durable accounts, video storage, transcoding, CDN delivery, moderation operations, or monetization.

## Structure

- `apps/mobile` — Flutter Android/iOS client
- `services/api` — Node.js API
- `docs` — architecture and local setup

## Requirements

- Flutter stable (with Android and iOS toolchains)
- Node.js 20+

See `docs/DEVELOPMENT.md` for setup and `docs/ARCHITECTURE.md` for the system design.
