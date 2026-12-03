# Architecture
Activation: Always On

- Treat the backend as the single source of truth; the 3D scene is strictly a view layer.
- Follow the one-way data flow: `agent action -> event (protocol) -> WebSocket -> store -> mapper -> robot action`.
- Persist events append-only and order every stream monotonically by `seq` inside `{ id, ts, seq, event }`.
- Render visuals and animations from REAL emitted events (or explicit `MOCK=1` server events) only; never invent fake client-side animations.
- Forbid direct cross-imports between `apps/web` and `apps/server`; share contracts exclusively via `@agent-office/protocol`.
- Keep all orchestration and LLM calls inside backend worker queues (`BullMQ`), streaming updates via Redis pub/sub to Fastify WebSocket clients.
