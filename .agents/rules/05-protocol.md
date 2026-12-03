# Protocol
Activation: Glob `packages/protocol/**`

- Define all event schemas, `AgentProfile`, and `EventEnvelope` (`{ id, ts, seq, event }`) ONLY in `packages/protocol`.
- Never redefine or duplicate event types in `apps/web` or `apps/server`.
- Follow the strict change order for any event modification: update the Zod schema first, update `docs/EVENTS.md`, update unit tests, then update producers and consumers.
- Make backward-compatible schema changes only unless the user explicitly approves a breaking change.
- Write Vitest unit tests covering both valid and invalid payloads for every schema.
