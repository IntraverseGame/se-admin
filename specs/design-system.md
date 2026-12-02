# Design system

## Purpose

The contract for how the admin app looks and behaves visually: one design
language ("warm paper"), a token set, a component catalogue, patterns for
layout, data visualization, and accessibility. The entry point for readers is
[DESIGN.md](../DESIGN.md); this is the hub of the specification.

## Scope

**Implemented (foundation):** the token file `src/styles/tokens.css` (both
themes) and the Tailwind entry `src/styles/index.css`, the theme choice (the
`preferences` module and `public/theme-init.js`, its pre-paint script), the
`src/shared/ui` set (button, card, badge, input, tooltip, confirm-dialog), and
the app shell.

**Planned (patterns to follow when a feature is built):** tables, forms, charts,
the tick meter, the heatmap, the KPI card, toasts, and the remaining components.
Chunks describe these as guidance for the first feature, not as existing code,
and say so.

Out of scope: product behavior of a screen (see [admin-app](./admin-app.md)) and
the security of the page (see [security](./security.md)).

## Contents

- [Design language](./design-system/design-language.md): principles, the look,
  voice and microcopy for staff, empty and error states.
- [Tokens](./design-system/tokens.md): every token with light and dark values,
  semantic usage rules, spacing, radius, and the type scale.
- [Components](./design-system/components.md): the catalogue, Base UI primitive
  to our component, variants, states, sizes, do and don't.
- [Data visualization](./design-system/data-visualization.md): TanStack Charts
  rules, tick meters, the heatmap, axes, tooltips, number formatting.
- [Layout and patterns](./design-system/layout-and-patterns.md): app shell,
  sidebar, top bar, page card, KPI card, tables, forms, dialogs, toasts.
- [Accessibility and motion](./design-system/accessibility-and-motion.md): WCAG
  AA, focus, keyboard, reduced motion, touch targets, theme parity.

## Contract

1. **Tokens only.** Colour literals exist only in `src/styles/tokens.css`.
   Components use semantic utilities. No Tailwind palette class, no arbitrary
   colour value, no colour keyword (`red`, `Canvas`), no `light-dark()`, no
   colour, border, or shadow in an inline style. `pnpm check:design` enforces it
   (ADR-008); the one static asset that cannot read the tokens, the SVG favicon,
   may hold only values `tokens.css` defines.
2. **Two themes, one set of names.** Every token has a light and a dark value
   under `:root` and `.dark`. A change is checked in both.
3. **Reuse first.** `src/shared/ui` is the only place primitives are styled; a
   component specific to one module lives in that module's `presentation/` and
   is composed from it. A new component has an entry in
   [components](./design-system/components.md) in the same change.
4. **Stack.** Base UI primitives, Tailwind CSS v4, `class-variance-authority`
   for variants, `clsx` and `tailwind-merge` for class merging, `lucide-react`
   for icons. A new UI library or icon set needs an ADR.
5. **Typeface.** Geist (sans) and Geist Mono, the family of the reference,
   self-hosted from the `@fontsource-variable/geist` and
   `@fontsource-variable/geist-mono` packages: variable weight, upright and
   italic, loaded by `main.tsx`. There is no remote font, so the Content
   Security Policy keeps `font-src 'self'` (see [security](./security.md)).
6. **One persisted value.** The theme choice (`light`, `dark`, or `system`) in
   `localStorage` key `se-admin.theme`; non-sensitive. It is applied before
   first paint by the external script `/theme-init.js`, because the CSP forbids
   inline script.

## Errors and edge cases

- A missing or invalid stored theme value falls back to `system`.
- With `prefers-color-scheme` unavailable, `system` resolves to light.
- If `localStorage` throws (blocked), the theme works for the session and is not
  persisted; nothing else breaks.

## Security

A theme script that read anything but the one key, or any style that loads a
remote resource, breaks the policy. Styles contain no `url()` to a remote host
(stylelint enforces it). See [security](./security.md).

## References

- [DESIGN.md](../DESIGN.md),
  [ADR-008](../decisions/ADR-008-design-language-and-token-only-styling.md),
  [ADR-002](../decisions/ADR-002-ui-stack.md),
  [`.ai/skills/design-system`](../.ai/skills/design-system/SKILL.md)
