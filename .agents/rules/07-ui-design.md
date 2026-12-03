# UI Design
Activation: Glob `apps/web/src/{ui,components,pages}/**`

- Follow the dark design system: centralize tokens in one Tailwind theme file, use `Space Grotesk`, `#1A212C` panels, rounded corners, and role accent colors (`#4C8DF6`, `#5BD68A`, `#F08A5D`, `#8B5CF6`).
- Enforce accessibility: use semantic `<button>`/`<a>` elements, visible focus rings, WCAG AA contrast, `aria-label` on icon-only buttons, and full keyboard navigation.
- Implement all required UI states explicitly: `empty`, `loading`, `error`, and `disconnected`.
- On mobile viewports (`<768px`), render a compact minimap card, agent list, and task input instead of the full 3D canvas.
- Write all user-facing UI text, labels, placeholders, and status messages in **Vietnamese**.
