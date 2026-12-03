# Architecture — Agent Office 3D

## System Overview

```text
+----------------------------------+         WebSocket (/ws)         +-------------------------------------------+
|            Browser               | <=============================> |               Server (Node 20)            |
|  React 18 + R3F + Drei + Bloom   |       Zod-validated JSON        |  Fastify + Orchestrator + Agent Runtime   |
|  Zustand Stores + A* Pathfinding |                                 |  BullMQ Workers + Redis Pub/Sub + Drizzle |
+----------------------------------+                                 +-------------------------------------------+
                                                                                           ^
                                                                                           | HTTPS / SDK
                                                                                           v
                                                                     +-------------------------------------------+
                                                                     |       Claude API + Sandboxed Tools/MCP    |
                                                                     +-------------------------------------------+
```

## End-to-End Task Data Flow
1. **Task Creation**: User submits a task via the web UI (REST `POST /tasks`). Fastify persists it in PostgreSQL and enqueues a job in BullMQ.
2. **Orchestration**: A BullMQ worker picks up the task, assigns it to `Planner`, and emits `task.update` (`running`).
3. **Execution & Streaming**: Each agent loop emits `agent.state`, `agent.moveTo`, `tool.call`, and `agent.say` events.
4. **Broadcast**: Events are appended to PostgreSQL (with monotonic `seq`) and published to Redis pub/sub; Fastify fans them out over `/ws`.
5. **3D Visualization**: The browser validates each envelope via `@agent-office/protocol`, updates Zustand, and queues robot actions.

## Agent Runtime Loop
1. Load task context, agent role prompt, and recent conversation/memory.
2. Emit `agent.state` (`thinking`) and call `@anthropic-ai/sdk` with tool definitions.
3. For each tool call: emit `tool.call` (`start`), run sandboxed tool with timeout/budget checks, emit `tool.call` (`end`), and feed the result back to Claude.
4. Emit `agent.say` for handoffs or final summaries and `task.update` (`done` or `failed`) when complete.

## Event-to-Animation Mapping
- `agent.state` -> transitions robot pose (`idle`, `thinking`, `working` typing, `talking`).
- `agent.moveTo` -> computes grid A* path avoiding obstacles and drives walking animation to anchor (`desk-1..4`, `meeting-1..6`, `lounge-1..2`) or `{ x, z }`.
- `agent.say` -> displays overhead Vietnamese/agent speech bubble (auto-fades after ~4s) and triggers talking nod.
- `tool.call` -> switches agent to `working` (typing) at desk and pulses monitor glow.
- `task.update` -> updates task board status and highlights assignee.

## Robot State Machine
```text
idle  <--->  walking  --->  sitting  <--->  working
  ^                            |               |
  +--------- talking <---------+---------------+
```
Commands (`moveTo`, `sit`, `stand`, `say`, `setState`) run sequentially per agent via a per-agent command queue.

## Persistence & Replay
- All events are stored in an **append-only** `events` table keyed by `(task_id, seq)` and timestamp `ts`.
- Clients track `lastSeq` and request missed events on WebSocket reconnect, enabling deterministic replay and time-scrubbing.

## Performance Budget
- **Frame rate**: 60 FPS on a mid-range laptop; **Draw calls**: < 150 (instanced chairs, plants, props).
- **Lights**: <= 4 realtime lights; emissive monitors + night windows + Bloom for atmosphere.
- **Loop discipline**: Zero allocations and zero React `setState` calls inside `useFrame`.

## Security Model
- Tools are jailed to a workspace root (path traversal blocked) with an explicit command allowlist.
- Per-task token budgets, tool timeouts, and BullMQ concurrency caps prevent runaway costs.
- Sensitive tools pause for explicit user confirmation via `approval.request`.
