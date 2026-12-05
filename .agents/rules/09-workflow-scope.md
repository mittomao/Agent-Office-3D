# Workflow & Scope
Activation: Always On

- Work strictly within the current phase defined in `docs/ROADMAP.md`; never add unrequested features or refactor unrelated code.
- Create and present an implementation plan before making large changes; wait for approval.
- Keep changes small, focused, and commit-sized.
- Definition of done: `pnpm typecheck`, `pnpm lint`, and `pnpm test` pass; `pnpm dev` runs cleanly; capture and inspect a browser screenshot against the reference for any visual change; report a short summary of changes and open issues.
- Update the phase status in `docs/ROADMAP.md` when a phase is completed.
- **Mandatory commit suggestion**: For every task that modifies code, always end the final response with a concise, ready-to-use commit message (conventional commit title + brief bullet overview describing the feature/fix and key changes).
