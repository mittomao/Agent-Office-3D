# AGENTS.md — Agent Office 3D

Browser-based 3D isometric office where Claude-powered AI agents work as square-headed robots.

## Top 5 Rules
1. **Backend is the source of truth**: 3D is strictly a view layer.
2. **Events live only in `packages/protocol`**: Validate every WebSocket message with Zod; never redefine event types.
3. **Real events only**: Visuals and animations must reflect real emitted events (or `MOCK=1`), never fake client loops.
4. **Sandbox all tools**: Jail file ops to the workspace, allowlist commands, enforce token/time limits, and gate sensitive tools.
5. **Stay in phase scope**: Implement only the current phase in `docs/ROADMAP.md`; UI text in Vietnamese, code in English.

Full rules: `.agents/rules/`
