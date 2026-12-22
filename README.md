# NEX — Personal AI Agent

NEX is a private, chat-first AI agent designed to help its owner work with GitHub repositories and an Android phone through a carefully permissioned Termux bridge.

## Product direction

- A conversational AI workspace for asking questions and planning technical tasks.
- GitHub connection for inspecting repositories and code. The current server integration supports read-only repository listing when configured.
- A planned Termux device bridge for running approved commands on the user's Android device. The bridge is **not implemented yet**.
- Explicit user approval before file changes, command execution, or other sensitive actions.
- Private accounts and server-side storage of provider credentials. Never put API keys or GitHub tokens in browser code or commit them to this repository.

## Current implementation status

- Login/session foundation and a web chat interface are present.
- AI chat requires server-side `NEX_AI_API_KEY` and `NEX_AI_MODEL` configuration.
- GitHub repository listing requires a server-side `NEX_GITHUB_TOKEN`.
- GitHub write operations, code-editing tools, and the Termux bridge are not yet available.
- The existing repository still contains legacy video-product modules being removed in stages; do not treat them as NEX agent features.

## Configuration

See [Agent setup](docs/AGENT_SETUP.md).

Important environment variables:

- `NEX_AI_API_KEY` — AI provider key, configured only on the server.
- `NEX_AI_MODEL` — model identifier supported by the configured provider.
- `NEX_AI_BASE_URL` — optional OpenAI-compatible API base URL.
- `NEX_GITHUB_TOKEN` — GitHub token stored only in the server environment.

## Run the API

Requirements: Node.js 20+.

```sh
cd services/api
npm install
npm test
npm start
```

The web interface is served by the API on its configured port (4000 by default).

## Security principles

- Keep credentials server-side and out of Git.
- Authenticate every private agent endpoint.
- Apply least-privilege GitHub permissions.
- Treat repository contents and tool output as untrusted data.
- Require explicit approval for sensitive actions.
- Do not expose a Termux HTTP service directly to the public internet. The future device bridge must use authenticated, outbound device pairing and a restricted command policy.

## Repository layout

- `services/api/src/routes/agent.js` — current AI chat and read-only GitHub endpoints.
- `services/api/src/middleware/auth.js` — API authentication middleware.
- `services/api/public` — web client.
- `docs/AGENT_SETUP.md` — configuration instructions.
- `docs/ARCHITECTURE.md` — architecture notes.
