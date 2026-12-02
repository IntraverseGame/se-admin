---
name: tailwind
description: Use when styling with Tailwind CSS v4 in the admin app. CSS-first config, token utilities only, cn() and cva, no arbitrary colour values, motion-safe transitions, and no @apply sprawl.
---

# tailwind

## Prerequisites

- [design-system](../design-system/SKILL.md) and
  [`specs/design-system/tokens.md`](../../../specs/design-system/tokens.md).

## Workflow

1. **CSS-first configuration.** Tailwind v4 is configured in
   `src/styles/index.css` (`@import "tailwindcss"`, `@theme`, and
   friends), not in a `tailwind.config` file. The Vite plugin
   (`@tailwindcss/vite`) does the work.
2. **Semantic tokens become utilities through `@theme inline`**: the CSS custom
   properties of `tokens.css` (`--background`, `--card`, ...) are mapped so that
   `bg-card`, `text-muted-foreground`, `border-border`, `ring-ring` exist.
3. **The default palette is switched off** with `--color-*: initial`, so only
   token utilities exist: `bg-red-500` or `text-zinc-700` simply do not compile.
   Do not re-enable it.
4. **No arbitrary colour values** (`bg-[#fff]`, `text-[rgb(...)]`), no colour in
   inline styles, no colour literal outside `tokens.css`. Arbitrary values are
   fine for non-colour needs (a one-off size) only when no scale step fits.
   `pnpm check:design` enforces the colour rules.
5. **`cn()`** from `src/shared/ui/cn.ts` (`clsx` plus `tailwind-merge`) merges classes;
   always pass the caller's `className` last so it can override.
6. **Variants with `cva`** (`class-variance-authority`) for components with
   variants and sizes; keep variant names to the catalogue's.
7. **`dark:` is rarely needed.** The tokens flip under `.dark`, so
   `bg-card` is right in both themes. Use `dark:` only for something a token
   cannot express, and then raise it as a missing token.
8. **Motion:** write transitions and animations with `motion-safe:` (or remove
   them under `motion-reduce:`), 100 to 200 ms.
9. **Class order** is handled by the formatter (oxfmt); do not hand-sort.
10. **No `@apply` sprawl.** Compose in components, not in CSS. `@apply` only for
    a base style (`@layer base`) or a third-party element you cannot add classes
    to; never to build a parallel component system.
11. **No remote resources** in CSS: no `@import url(...)`, no remote `url()`, no
    remote font; stylelint enforces it.
12. **Spacing and type** follow the scales in the tokens spec; density is
    compact by default.

## Constraints

- Tokens only; a missing role is a new token in both themes, proposed in
  `tokens.md`, not a literal.
- No second CSS framework or CSS-in-JS.
- Do not change the Tailwind or plugin version without
  [add-a-dependency](../add-a-dependency/SKILL.md).

## Useful commands

```sh
pnpm dev
pnpm lint:css
pnpm check:design
```

## Expected output

Components styled with token utilities, variants via `cva`, working in both
themes.

## References

- Tailwind CSS v4: <https://tailwindcss.com/docs> (theme variables, `@theme
  inline`, dark mode, functions and directives).
- `class-variance-authority`: <https://cva.style/docs>.
- [design-system](../design-system/SKILL.md), [vite](../vite/SKILL.md)
