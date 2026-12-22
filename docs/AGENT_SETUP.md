# NEX agent setup

This branch adds an authenticated agent chat endpoint and a server-side, read-only GitHub repository listing endpoint.

## Required server secrets

Set these as Railway Variables (or equivalent server-side environment variables). Never put secrets in frontend files, mobile apps, Git commits, or chat messages.

- `NEX_AI_API_KEY`: API key for an OpenAI-compatible chat-completions provider.
- `NEX_AI_MODEL`: exact model identifier accepted by that provider.
- `NEX_AI_BASE_URL`: optional API base URL; defaults to `https://api.openai.com/v1`.
- `NEX_GITHUB_TOKEN`: fine-grained GitHub token. Restrict repository access to selected repositories and grant Contents: Read-only / Metadata: Read-only as needed. The current NEX endpoint only lists repositories; it does not write to GitHub.

After setting the variables, redeploy the API and sign in to NEX. The agent status endpoint is `GET /api/web/agent/status`; repository listing is `GET /api/web/agent/github/repositories`. Both require the NEX login cookie.

## Current capability boundary

- AI chat: enabled only after the AI key and model are configured.
- GitHub: server-side authenticated repository listing only. No file edits, commits, pull requests, or command execution are enabled yet.
- Termux: not connected. A safe Android-side bridge still needs to be installed and paired. Do not expose a Termux HTTP server directly to the public internet. The planned bridge must initiate an outbound authenticated connection, use an explicit command allowlist, and require confirmation for destructive commands.

## Safe next step

Configure the AI provider first, then add a GitHub fine-grained token as a Railway secret with read-only access to the selected repositories. Verify the status page and repository endpoint before enabling any write permissions.
