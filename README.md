# Agent Office 3D

**Status: Phase 0 (planning)**

> Văn phòng 3D nơi các AI agent làm việc cùng bạn.

Agent Office 3D is a browser-based 3D isometric office where each AI agent is represented as a cute square-headed robot at its own desk. Users assign tasks in Vietnamese; backend agents powered by Claude (with tool use) collaborate, reason, and execute sandboxed tools while emitting real-time events. The frontend validates every event and translates it into live 3D robot animations—walking, sitting, typing, talking, and meeting—so the 3D scene always reflects real backend state.

## Preview (Planned)

```text
[ Planned Screenshot: Dark isometric cutaway office (#0F141B) with glowing monitors,
  glass walls, night skyline windows, and square-headed role-colored robots ]
```

## Key Features

- **Real-time 3D Isometric Office**: Low-poly dark cutaway office (`#0F141B` / `#2A303B` / `#1E3A5F`) with warm lighting, glowing monitors, and Space Grotesk UI.
- **Backend as Single Source of Truth**: Every robot movement and state change is driven by validated backend events—never fake client-side loops.
- **Claude-Powered Multi-Agent Team** *(planned)*: Specialized roles (`Planner`, `Coder`, `Research`, `Reviewer`) collaborating via BullMQ and Redis pub/sub.
- **Event Replay & Ordering** *(planned)*: Append-only event log with monotonic sequence numbers (`seq`) supporting WebSocket resume and task replay.
- **Sandboxed Tool Execution** *(planned)*: Workspace-scoped file/command tools with allowlists, token budgets, timeouts, and approval gates for sensitive actions.
- **Mock Mode (`MOCK=1`)**: Scripted WebSocket event stream for rapid frontend and 3D development without needing Postgres, Redis, or an API key.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Monorepo | pnpm workspaces, Turborepo |
| Frontend (`apps/web`) | React 18, TypeScript, Vite, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, Zustand, Tailwind CSS |
| Backend (`apps/server`) | Node 20, TypeScript, Fastify, `@fastify/websocket`, Drizzle ORM, PostgreSQL (+pgvector *planned*), Redis, BullMQ, `@anthropic-ai/sdk` |
| Shared Protocol (`packages/protocol`) | Zod schemas and inferred TypeScript types |
| Testing & CI | Vitest, Playwright *(planned)*, GitHub Actions |
| Deployment *(planned)* | Frontend on Vercel / Cloudflare Pages; Backend on Fly.io / Railway |

## Repository Structure

```text
agent-office-3d/
├── apps/
│   ├── web/              # React + R3F 3D isometric client (Vietnamese UI)
│   └── server/           # Fastify + WebSocket + agent runtime (planned full loop)
├── packages/
│   └── protocol/         # Shared Zod event schemas & TS types
├── docs/
│   ├── ARCHITECTURE.md   # System diagram, data flow, state machine, budgets
│   ├── EVENTS.md         # WebSocket event contract & envelope spec
│   └── ROADMAP.md        # Phased delivery plan, milestones, and risks
├── AGENTS.md             # Engineering & AI coding agent rules
└── README.md
```

## Getting Started

### Prerequisites

- Node.js >= 20
- pnpm >= 10
- Docker & Docker Compose *(optional for `MOCK=1`, required for Postgres/Redis in later phases)*

### Installation & Setup

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Copy environment variables:

   ```bash
   cp .env.example .env
   ```

   Keep `MOCK=1` in `.env` to run the scripted mock event stream without database or API keys.

3. Start both frontend and backend in development mode:

   ```bash
   pnpm dev
   ```

## Scripts

| Script | Description |
| --- | --- |
| `pnpm dev` | Run `apps/web` and `apps/server` concurrently via Turborepo |
| `pnpm build` | Build all packages and apps |
| `pnpm lint` | Run ESLint across the workspace |
| `pnpm typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `pnpm test` | Run unit tests with Vitest |

## Documentation

- [AGENTS.md](./AGENTS.md) — Project rules for all AI coding agents and contributors
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Architecture, data flow, and performance budget
- [docs/EVENTS.md](./docs/EVENTS.md) — Event contract and envelope specification
- [docs/ROADMAP.md](./docs/ROADMAP.md) — Phased roadmap, milestones, and risk register
