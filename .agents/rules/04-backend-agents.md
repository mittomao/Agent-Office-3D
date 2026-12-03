# Backend & Agents
Activation: Glob `apps/server/**`

- Execute the standard agent loop: `message -> model -> tools -> results -> repeat` until final output.
- Emit a validated `@agent-office/protocol` event at every meaningful step (`agent.state`, `agent.moveTo`, `tool.call`, `agent.say`, `task.update`).
- Support the 4 core roles (`Planner`, `Coder`, `Research`, `Reviewer`), each with a dedicated system prompt and explicit tool allowlist.
- Enforce per-task token budgets, global execution timeouts, BullMQ concurrency limits, and graceful task cancellation.
- Validate all HTTP/WebSocket inputs and environment variables with Zod.
- Persist events append-only in PostgreSQL to enable deterministic replay and `lastSeq` WebSocket resume.
- Log token usage and estimated cost per agent and per task.
- Keep `MOCK=1` mode working cleanly without requiring Postgres, Redis, or an Anthropic API key.
