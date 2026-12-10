# ADR-0002 — Tailwind CSS and shadcn/ui as the Portal Design System

## Status

Accepted — 2026-12-07

## Context

The Internal Transfer web application styles every screen through a single hand-written `styles.css` of element and utility selectors (`.card`, `.nav-item`, `.status-chip`, bare `button`, `select`, `input` rules). Five feature screens share it.

This has produced concrete problems:

- Styling is global and positional. A rule written for one screen silently changes another, because the selectors target elements rather than components.
- There are no reusable interface primitives. Each screen re-implements its own buttons, form rows, lists and status chips, so spacing, weight and colour drift between screens.
- Accessibility affordances are inconsistent. Focus rings, disabled states, `aria` wiring and keyboard behaviour are hand-rolled per screen, and dropdowns, dialogs and menus have no shared keyboard model.
- BR-028 requires a single consistent, accessible interface across the journey, which the current approach cannot hold as screens are added.

`constitution.md` §1 fixes the frontend framework, routing, server-state and HTTP client. It does not name a styling approach, so no rule is being overridden; but a project-wide presentation decision is expensive to reverse once every screen depends on it, which meets the §16 threshold for an ADR.

## Decision

Adopt **Tailwind CSS v4** as the styling mechanism and **shadcn/ui** as the component layer for the web application.

1. **Tailwind CSS v4** is configured through the `@tailwindcss/vite` plugin with CSS-first configuration in `src/styles.css`. Design tokens (colour, radius, spacing) are declared as CSS custom properties on `:root` and consumed through `@theme inline`, so the palette is changed in one place.

2. **shadcn/ui components are vendored into the repository** under `src/components/ui/`. They are source files owned by this project, not a runtime dependency: shadcn/ui distributes components by copy. They are built on Radix UI primitives, which supply the keyboard interaction, focus management and `aria` wiring that the hand-rolled controls lacked.

3. **Runtime dependencies added**: `tailwindcss`, `@tailwindcss/vite`, `tw-animate-css`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, and the Radix primitives actually used (`@radix-ui/react-slot`, `@radix-ui/react-label`, `@radix-ui/react-select`, `@radix-ui/react-separator`). Each was reviewed before installation as `constitution.md` §5 requires. No component library is added that owns application state.

4. **Feature screens compose primitives; they do not restyle them.** A screen imports `Button`, `Card`, `Select` and so on. New visual variants are added to the primitive through its `cva` variants, not through per-screen overrides.

5. **`styles.css` retains only the theme layer** — tokens, base element resets and the Tailwind entry point. Per-screen class rules are removed.

6. **Tests continue to assert user-observable behaviour**, per `constitution.md` §4. Because Radix controls are not native `<select>` elements, tests interact with them by role and accessible name rather than by `selectOptions`, and jsdom is given the pointer and layout shims Radix expects. This is a test-mechanics change, not a change in what is asserted.

## Consequences

### Positive

- One source of truth for spacing, colour, radius and typography across all screens, which is what BR-028 asks for.
- Accessibility improves by default: Radix supplies focus traps, roving tabindex, `aria-expanded`/`aria-controls` wiring and type-ahead on menus.
- Component variants are declared once and reused, so a new screen is composition rather than new CSS.
- Vendored components mean no upgrade is forced on the project by an upstream release, and every component is reviewable in the diff.

### Negative

- The web application's dependency count rises. Mitigated by vendoring only the primitives actually used rather than installing a whole component library.
- Radix controls need jsdom shims (`hasPointerCapture`, `setPointerCapture`, `releasePointerCapture`, `scrollIntoView`, `ResizeObserver`) in the Vitest setup file, and the existing select-based tests were rewritten to drive listbox interactions.
- Utility classes make markup denser to read than semantic class names.
- Vendored components are the project's to maintain; upstream fixes must be pulled in deliberately.

### Rejected alternatives

| Alternative | Reason for rejection |
|---|---|
| Keep hand-written CSS, add a naming convention | Does not provide interaction/accessibility primitives, which is the larger half of the problem. |
| CSS Modules or styled-components | Solves scoping but still leaves every control and its keyboard behaviour to be written by hand. |
| Material UI / Ant Design as a runtime dependency | Heavier, harder to align to an organisational design language, and the component source is not owned by the project. |
| Tailwind without shadcn/ui | Solves the token problem but leaves accessible dropdowns, dialogs and menus unsolved. |

## Affected artefacts

- `.ai-context/architecture.md` §3, §23, §27.
- `.ai-context/BRD.md` — BR-028.
- `apps/web` — `src/components/ui/`, `src/lib/utils.ts`, `src/styles.css`, `vite.config.ts`, `tsconfig.app.json` (path alias), and every feature screen.

## Review

| Review | Outcome |
|---|---|
| Engineering | Accepted 2026-12-07 |
| Architecture | Accepted 2026-12-07. Presentation-layer only: no application state moves into the component layer and no constitution §1 decision is displaced. |
