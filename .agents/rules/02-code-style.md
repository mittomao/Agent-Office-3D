# Code Style
Activation: Always On

- Enable `strict: true` in TypeScript; forbid `any` (`@typescript-eslint/no-explicit-any: error`) and forbid non-null assertions (`!`) without an explanatory comment.
- Keep files under ~250 lines; one React component per file; place custom hooks in `/hooks`.
- Prefer named exports over default exports across components, hooks, and utilities.
- Use `PascalCase` for components/types, `camelCase` for functions/variables, and `UPPER_SNAKE_CASE` for module constants.
- Order imports cleanly: external packages, workspace packages (`@agent-office/*`), internal relative modules, then type-only imports.
- Handle errors with typed errors or explicit narrowing; never use empty/silent `catch` blocks.
- Remove dead code and commented-out code before committing; write small, pure functions with meaningful names.
- Use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`).
