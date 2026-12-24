# NEX

Private AI assistant with responsive web UI, Flutter starter, invitation-gated accounts, owner-isolated PostgreSQL conversations, and server-side OpenAI Responses API integration.

## Run
1. Copy `.env.example` to `.env`; set a strong `JWT_SECRET` and private `INVITE_CODE`.
2. Set `OPENAI_API_KEY` on the server only. Never put it in browser/mobile code or Git.
3. Run `docker compose up --build` and open http://localhost:8080.

Flutter: open `apps/mobile`, then run `flutter run --dart-define=API_BASE_URL=https://your-domain.example`.

This is the tested-in-progress foundation, not exact ChatGPT feature parity. Web search, files, images, voice, agents, tools, quotas, admin, GDPR workflows and production hardening are separate milestones in `docs/ROADMAP.md`.

## Autonomous agent (NEX Agent)

NEX now ships an autonomous coding agent that can inspect, edit and run code inside a
per-user sandbox workspace.

- Tools: `list_files`, `read_file`, `write_file`, `edit_file`, `search_files`, `run_command`, `fetch_url`, `web_search`, `update_plan` (file tools confined to the workspace).
- Endpoints (auth required): `POST /api/agent/run` (JSON) and `POST /api/agent/stream` (live SSE steps).
- Web UI: open `/agent.html`.
- Safety: file paths are confined to the workspace (no `../` or absolute escapes); catastrophic shell commands are refused; commands time out (default 30s, max 120s) and output is capped; `fetch_url` refuses private/loopback addresses (SSRF guard).
- Config: `OPENAI_BASE_URL`, `AGENT_WORKSPACE_ROOT`, `AGENT_MAX_STEPS`, `TAVILY_API_KEY` (optional web search), `AGENT_ALLOW_PRIVATE_NET`.

> Security note: the current executor confines commands to a directory with a denylist and
> timeouts. For untrusted, multi-tenant production use, run each task in an isolated container
> (e.g. Docker) instead of directly on the host.
