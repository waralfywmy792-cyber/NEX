# NEX AI

NEX is being rebuilt as a polished, Arabic-first AI assistant for web, Android, and iOS. The web client is responsive and designed to feel like a finished consumer application rather than a generic hosting template.

## Current implementation

- Clean white interface with a responsive sidebar, conversation history, prompt suggestions, mobile navigation, and optional dark appearance.
- Arabic RTL layout with accessible controls and responsive desktop/mobile breakpoints.
- Browser-local conversation history for the current web prototype.
- Node.js/Express API with a server-side, OpenAI-compatible chat adapter.
- API keys are read only from server environment variables and are never sent to the browser.
- Basic request validation, payload limits, upstream timeout handling, and per-process rate limiting.

## AI provider configuration

Copy `.env.example` to `.env` in `services/api` and configure:

- `AI_API_KEY`: secret API key for your chosen compatible provider.
- `AI_BASE_URL`: provider API base URL (defaults to `https://api.openai.com/v1`).
- `AI_MODEL`: model identifier supported by that provider.

Never commit `.env`, put a provider key in frontend code, or send a secret key in chat. Configure secrets through your hosting provider's private environment-variable settings.

## Run the web app

Requirements: Node.js 20+.

```sh
cd services/api
npm install
cp .env.example .env
# Edit .env using your hosting/provider settings
npm start
```

Open `http://localhost:4000`. The interface loads without an AI key, but sending messages requires a configured provider.

## Current limitations — not production-ready yet

- Authentication and invited-user access control are not implemented in this rebuild yet. Do not expose the prototype publicly with private conversations.
- Conversations are currently stored in the browser's local storage, not synchronized or encrypted in a server database.
- File/image analysis, voice, tools, agent orchestration, and native Flutter chat screens remain to be built.
- Add persistent database storage, secure sessions, invite-only authorization, CSRF protections, observability, backups, and deployment hardening before a public launch.
- The API adapter currently targets OpenAI-compatible `/chat/completions` providers; provider-specific capabilities may differ.

## Project structure

- `services/api/public` — responsive web interface.
- `services/api/src/routes/ai.js` — server-side AI provider adapter.
- `services/api/src/app.js` — Express application and static hosting.
- `apps/mobile` — Flutter app workspace to be rebuilt for the same assistant experience.
- `docs` — architecture and implementation notes.
