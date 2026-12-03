# Antigravity Rules Index

To change a rule's activation mode in Antigravity, open **Customizations -> Rules**.

| File | Activation | Covers |
| --- | --- | --- |
| [00-project-context.md](./00-project-context.md) | Always On | Product summary, stack, visual palette, language policy |
| [01-architecture.md](./01-architecture.md) | Always On | Source of truth, event flow, strict package boundaries |
| [02-code-style.md](./02-code-style.md) | Always On | Strict TS, file limits, naming, error handling, commits |
| [03-3d-scene.md](./03-3d-scene.md) | Glob `apps/web/src/{scene,robots,three}/**` | 60 FPS budget, instancing, refs, swappable GLB, robot FSM |
| [04-backend-agents.md](./04-backend-agents.md) | Glob `apps/server/**` | Claude agent loop, roles, budgets, persistence, `MOCK=1` |
| [05-protocol.md](./05-protocol.md) | Glob `packages/protocol/**` | Single Zod schema source, envelope, compatibility, tests |
| [06-security.md](./06-security.md) | Always On | `.env` secrets, sandboxing, allowlists, approvals, rate limits |
| [07-ui-design.md](./07-ui-design.md) | Glob `apps/web/src/{ui,components,pages}/**` | Dark theme tokens, a11y, states, mobile layout, Vietnamese UI |
| [08-testing-quality.md](./08-testing-quality.md) | Always On | Vitest unit coverage, Playwright e2e, regression discipline |
| [09-workflow-scope.md](./09-workflow-scope.md) | Always On | Phase scope, planning, Definition of Done, roadmap updates |
