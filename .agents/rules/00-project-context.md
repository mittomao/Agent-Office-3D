# Project Context
Activation: Always On

- **Agent Office 3D**: Browser-based 3D isometric office where Claude-powered AI agents appear as square-headed robots at their desks.
- Backend agents execute tool-using loops and emit typed events; the frontend translates real events into 3D robot animations.
- Stack: `pnpm` + Turborepo monorepo (`apps/web` React 18/R3F/Zustand/Tailwind, `apps/server` Node 20/Fastify/Drizzle/Postgres/Redis/BullMQ/Anthropic SDK, `packages/protocol` Zod).
- Tests: Vitest (unit) and Playwright (e2e).
- Repo layout: `apps/web/`, `apps/server/`, `packages/protocol/`, `docs/`.
- Visual identity: dark isometric cutaway office, low-poly, warm lights, glowing monitors, glass walls with night windows.
- Palette: background `#0F141B`, floor `#2A303B`, glass `#1E3A5F`, panel `#1A212C`, blue `#4C8DF6`, green `#5BD68A`, orange `#F08A5D`, purple `#8B5CF6`; font `Space Grotesk`.
- Language policy: all user-facing UI text in **Vietnamese**; all code, comments, filenames, and identifiers in **English**.
