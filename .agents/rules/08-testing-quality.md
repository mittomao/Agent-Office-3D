# Testing & Quality
Activation: Always On

- Use Vitest for unit tests covering protocol schemas, A* pathfinding, robot FSM/command queue, token budget limits, and path-traversal guards.
- Use Playwright for end-to-end tests in `MOCK=1` mode covering the primary user flow.
- Add or update tests alongside every behavior change.
- Fix root causes when tests fail; never weaken assertions or skip tests to pass CI.
- Include a regression test with every bug fix.
