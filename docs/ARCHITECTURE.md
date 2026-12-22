# NEX architecture

NEX is a private AI-agent application with a web client and a Flutter mobile client for Android and iOS.

## Target system

- Web and mobile chat interfaces for the NEX agent.
- Node.js API for authenticated accounts, AI-provider requests, and connected tools.
- GitHub integration, starting with server-side read-only repository access.
- A future Termux device bridge for approved tasks on the user's Android phone.
- Durable account and conversation storage, with server-side secret management.

## Agent execution model

1. The user sends a request through the authenticated NEX interface.
2. The AI interprets the request and identifies whether a connected tool is needed.
3. Read-only operations can run within their configured permission scope.
4. Any future write, command execution, or sensitive operation must show the exact proposed action and wait for explicit user approval.
5. The agent reports the real tool result and never claims an action succeeded without confirmation from the tool.

## Security requirements

Keep provider keys and GitHub tokens on the server. Use least-privilege GitHub permissions, authenticated device pairing, short-lived device credentials, command allowlists, audit logs, and per-action approval. Treat repository contents and tool output as untrusted input. Never expose a Termux listener directly to the public internet.

## Current boundary

The current implementation includes authenticated web/mobile chat clients, AI chat after provider configuration, and read-only GitHub repository listing after token configuration. GitHub file changes and the Termux bridge are not implemented yet. Production deployment still needs durable account storage, backups, monitoring, and a tested device-connection design.