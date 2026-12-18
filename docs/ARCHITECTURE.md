# NEX AI architecture

NEX is being rebuilt as an Arabic-first AI assistant across web, Android, and iOS. The goal is a polished, private assistant experience with a secure server-side model connection.

## Current structure
- Responsive web client: HTML, CSS, and JavaScript served by Express.
- Flutter client: shared Android/iOS chat experience.
- Node.js 20+ API: validates conversation messages and forwards them to an OpenAI-compatible provider.
- Provider credentials are read from server environment variables only; they are never returned to clients.

## Planned services
- Identity and invitation service for owner-controlled access.
- PostgreSQL for users, conversations, messages, settings, and audit records.
- Encrypted provider-key vault with rotation and deletion.
- File/image ingestion and private object storage.
- Agent orchestration with scoped tools and explicit approval for sensitive actions.
- Voice input/output and cross-device conversation sync.

## Security boundaries
- Never put provider keys in browser code, mobile builds, Git, or chat messages.
- Enforce invite-only authorization before allowing private access.
- Require explicit confirmation for destructive, publishing, financial, or external side-effect actions.
- Add request quotas, audit trails, backups, retention controls, and monitoring before production.

## Current limitations
The current branch is an early functional foundation, not a production-ready ChatGPT replacement. Authentication, invited-user permissions, durable encrypted conversation storage, files/images, voice, tools, and multi-agent execution are not yet implemented. Model quality and features depend on the selected provider and plan.
