# NEX

Private AI assistant with responsive web UI, Flutter starter, invitation-gated accounts, owner-isolated PostgreSQL conversations, and server-side OpenAI Responses API integration.

## Run
1. Copy `.env.example` to `.env`; set a strong `JWT_SECRET` and private `INVITE_CODE`.
2. Set `OPENAI_API_KEY` on the server only. Never put it in browser/mobile code or Git.
3. Run `docker compose up --build` and open http://localhost:8080.

Flutter: open `apps/mobile`, then run `flutter run --dart-define=API_BASE_URL=https://your-domain.example`.

This is the tested-in-progress foundation, not exact ChatGPT feature parity. Web search, files, images, voice, agents, tools, quotas, admin, GDPR workflows and production hardening are separate milestones in `docs/ROADMAP.md`.
