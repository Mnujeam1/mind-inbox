# Mind Inbox — Agent / Codex Execution Contract

Mind Inbox is a focused personal knowledge capture and retrieval product. Keep the product intentionally small, calm, and fast.

## Product principles

- Capture first, organize later.
- Retrieval must be more useful than manual folder management.
- Personal content is private by default.
- Mobile and desktop should remain equally usable.
- Avoid turning the product into a generic workspace or project-management suite.

## Architecture

Use the existing repository stack and patterns before introducing new dependencies. Preserve the current TypeScript/React application architecture and typed server/data boundaries.

## Privacy and security

- Never commit user notes, recordings, transcripts, API keys, access tokens, database credentials, or provider secrets.
- Treat captured thoughts and voice-derived content as sensitive personal data.
- AI retrieval must operate only on data authorized for the current user/session.
- Do not add public sharing, analytics, or external synchronization by default without an explicit product decision.

## Change discipline

Before adding a feature, confirm it improves one of the core jobs:

1. faster capture;
2. better retrieval;
3. clearer history;
4. safer/private operation.

Keep README claims factual. Do not describe experimental AI behavior as production-grade or claim privacy/security properties that are not implemented and tested.