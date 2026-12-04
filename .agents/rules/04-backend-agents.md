# Backend & Agents
Activation: Glob `apps/server/**`

- Execute the standard agent loop: `message -> model -> tools -> results -> repeat` until final output.
- Emit a validated `@agent-office/protocol` event at every meaningful step (`agent.state`, `agent.moveTo`, `tool.call`, `agent.say`, `task.update`).
- Support the 5 office roles, each with a dedicated system prompt, desk anchor, and explicit tool allowlist (never grant `write_file` to non-coding roles):
  - **Giám đốc (`director`, `desk-5`, `#F59E0B`)**: Strategic direction, risk identification, and final executive sign-off **only for `important` priority tasks**. Allowed tools: `list_files`, `read_file`, `run_command`.
  - **Planner (`planner`, `desk-1`, `#4C8DF6`)**: Lead architect; breaks tasks into actionable steps. Read-only. Allowed tools: `list_files`, `read_file`.
  - **Research (`research`, `desk-3`, `#8B5CF6`)**: Context gathering and requirement verification. Read-only. Allowed tools: `list_files`, `read_file`.
  - **Coder (`coder`, `desk-2`, `#5BD68A`)**: Implements changes and builds outputs in the sandboxed workspace; **the only role permitted to write files**. Allowed tools: `list_files`, `read_file`, `write_file`, `run_command`.
  - **Reviewer (`reviewer`, `desk-4`, `#F08A5D`)**: Verifies quality and runs allowlisted tests/checks without modifying files. Allowed tools: `list_files`, `read_file`, `run_command`.
- Enforce task pipeline routing by priority: `normal` runs `planner -> coder -> reviewer`; `important` runs `director -> planner -> coder -> reviewer -> director` (final sign-off).
- Enforce per-task token budgets, global execution timeouts, BullMQ concurrency limits, and graceful task cancellation.
- Validate all HTTP/WebSocket inputs and environment variables with Zod.
- Persist events append-only in PostgreSQL to enable deterministic replay and `lastSeq` WebSocket resume.
- Log token usage and estimated cost per agent and per task.
- Keep `MOCK=1` mode working cleanly without requiring Postgres, Redis, or an Anthropic API key.
