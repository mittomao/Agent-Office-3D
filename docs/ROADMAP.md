# Roadmap — Agent Office 3D

## Phase Overview

| Phase | Goal | Key Deliverables | Done When | Status |
| --- | --- | --- | --- | --- |
| Phase 0: Foundation | Bootstrap monorepo & event pipeline | pnpm + Turborepo, `packages/protocol`, Fastify `/health` & `/ws` (`MOCK=1`), CI, debug event list | Mock events show live in the web app | Done |
| Phase 1: Static office scene | Build dark isometric 3D office | Orthographic camera, procedural furniture, lighting/bloom, layout config with anchors, walkable-area data | 60 FPS and under 150 draw calls | Done |
| Phase 2: Robots and motion | Add animated robot agents | Procedural robot, animations, A* pathfinding, per-agent FSM & command queue, name tags/bubbles, dev panel | Robots walk, sit, type and talk on command | Done |
| Phase 3: Agent backend | Real Gemini multi-agent execution | Postgres + Drizzle, Gemini tool-use runtime, 4 roles, sandboxed tools, BullMQ orchestrator, REST + WS API | A task is delegated and completed with a visible event stream | Done |
| Phase 4: Connect 3D to agents | Bind live backend events to 3D | WS client with reconnect/resume (`lastSeq`), event-to-action mapper, action queue | A real task is visualized end to end | Done |
| Phase 5: UI and interaction (MVP) | Complete user-facing product UI | Vietnamese sidebar, agent detail panel, task board, new-task modal, auth, mobile layout | A new user can log in, assign a task and follow it | Done |
| Phase 6: Advanced | Rich collaboration & polish | Event replay, long-term memory (`pgvector`), team meetings, tool approvals, office customization, sound | Advanced workflows operate end to end | Done |
| Phase 7: Optimize and harden | Production readiness & security | Performance presets, container sandbox, rate limits, cost dashboard, Playwright e2e tests | E2E suite passes and sandbox/limits verified | Done |
| Phase 8: Launch | Public release & observability | Cloud deployment, Langfuse/OTel & Sentry monitoring, closed beta, feedback loop | Live beta serving users with telemetry | Planned |

## Phase Descriptions

- **Phase 0 — Foundation**: Set up the pnpm + Turborepo monorepo (`apps/web`, `apps/server`, `packages/protocol`), linting, formatting, Vitest, Docker Compose, GitHub Actions CI, and a `MOCK=1` server feeding a Zustand debug event list.
- **Phase 1 — Static office scene**: Build the dark isometric cutaway office in `@react-three/fiber` with procedural furniture components, named anchors (`desk-1..4`, `meeting-1..6`, `lounge-1..2`), instanced props, Bloom/ToneMapping, and exported walkable-area geometry.
- **Phase 2 — Robots and motion**: Create the procedural square-headed robot skeleton, smooth damped animations, grid A* pathfinding, sequential command queue, `<Html>` name tags/speech bubbles, and a `"D"` dev panel for offline testing.
- **Phase 3 — Agent backend**: Implement PostgreSQL persistence with Drizzle ORM, BullMQ task queues, Redis pub/sub, sandboxed workspace tools, and the multi-agent runtime for Manager, Planner, Coder, Research, Reviewer, and Tester (Browser E2E QA).
- **Phase 4 — Connect 3D to agents**: Replace mock-only flows with a resilient WebSocket client supporting `lastSeq` resume and an event-to-action mapper feeding each robot's command queue.
- **Phase 5 — UI and interaction (MVP)**: Deliver the full Vietnamese product interface—sidebar navigation, task creation modal, Kanban/task board, agent inspector, authentication, and responsive mobile layout.
- **Phase 6 — Advanced**: Add deterministic event replay, `pgvector` long-term memory, multi-agent meeting room sync, `approval.request` gates for sensitive tools, office theming, and subtle audio cues.
- **Phase 7 — Optimize and harden**: Add graphics quality presets, isolated container sandboxing for agent commands, API rate limiting, token cost dashboards, and Playwright end-to-end tests.
- **Phase 8 — Launch**: Deploy frontend (Vercel/Cloudflare Pages) and backend (Fly.io/Railway), wire up Langfuse/OpenTelemetry and Sentry monitoring, and run a closed beta with feedback iteration.

## Milestones

- **End of Week 2**: Phases 0–1 complete — monorepo, protocol, mock stream, and 60 FPS static 3D office.
- **End of Week 4**: Phases 2–3 complete — animated robots with pathfinding and live Claude multi-agent backend.
- **End of Week 6**: Phases 4–5 complete — full MVP connecting real backend tasks to 3D robots and Vietnamese UI.
- **End of Week 8**: Phases 6–8 complete — replay, hardening, e2e tests, monitoring, and closed beta launch.

## Risks

| Risk | Mitigation |
| --- | --- |
| Asset time | Build all furniture and robots as swappable procedural components first; swap in `.glb` models later. |
| Performance | Enforce instancing, <= 4 realtime lights, zero `useFrame` allocations, and `< 150` draw calls via perf overlay. |
| LLM cost | Set strict per-task token budgets, step caps, and cheaper models for routing/summarization. |
| Unsafe agent actions | Jail tools to a workspace directory, allowlist commands, and gate sensitive tools behind `approval.request`. |
| 3D/backend drift | Keep all event contracts solely in `packages/protocol` with Zod validation on every boundary. |
| Scope creep | Strictly execute only the current phase's deliverables and defer extras to later phases. |
