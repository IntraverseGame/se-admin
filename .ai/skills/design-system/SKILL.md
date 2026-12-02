---
name: design-system
description: Use when building or changing any UI in the admin app: a screen, a component, a style, a token, a chart. Reads the design language first, uses tokens only, reuses components before adding one, and checks both themes.
---

# design-system

The language is "warm paper": calm, dense, hairline borders, restrained colour.
Entry point: [DESIGN.md](../../../DESIGN.md). Decision:
[ADR-008](../../../decisions/ADR-008-design-language-and-token-only-styling.md).

## Prerequisites

- [DESIGN.md](../../../DESIGN.md) and the chunks your change touches in
  [`specs/design-system/`](../../../specs/design-system.md): language, tokens,
  components, data visualization, layout and patterns, accessibility and motion.
- [.ai/memories/design.md](../../memories/design.md) for orientation.

## Workflow

1. **Read first.** Find the pattern in `layout-and-patterns.md` and the
   component in `components.md` before writing anything.
2. **Reuse.** Use what is in `src/shared/ui/`. Add a component
   only when no existing one can be composed to do the job.
3. **Tokens only.** Style with semantic token utilities (`bg-card`,
   `text-muted-foreground`, `border-border`, `ring-ring`, `bg-primary`,
   `text-success`, and the tone pairs). If a token is missing, propose one in
   `tokens.md` with both a light and a dark value; do not reach for a literal.
4. **Forbidden**: a hex, `rgb()`, `hsl()`, or `oklch()` literal outside
   `src/styles/tokens.css`; a Tailwind palette class (`bg-red-500`,
   `text-zinc-700`); an arbitrary colour value (`bg-[#fff]`); a colour in an
   inline style; a new UI library or icon set (an ADR is needed; icons come from
   `lucide-react`); a remote font (the typeface is Geist and Geist Mono, self-hosted).
5. **Build with Base UI primitives** (variants through `cva`, classes merged with
   `clsx` and `tailwind-merge`); states: default, hover, focus-visible,
   disabled, loading, invalid.
6. **Accessibility**: visible focus ring, full keyboard path, accessible names,
   AA contrast, information never by colour alone, reduced motion honored.
7. **Both themes.** Check the change in light and dark (toggle the theme, or
   render the component test under both classes). A change checked in one theme
   is incomplete.
8. **Document.** A new component gets an entry in `components.md` (primitive,
   variants, sizes, states, do and don't) in the same change; a new pattern goes
   in `layout-and-patterns.md`; a token change goes in `tokens.md`.
9. **Test.** A component test for behavior and accessibility; the design rules
   check must pass.
10. Run `pnpm check:design` (and `pnpm check`); stop for human review.

## Constraints

- `pnpm check:design` enforces the colour and library rules
  (`tools/check-design-rules.ts`, and stylelint's colour rules outside
  `tokens.css`); never weaken it to pass.
- The only persisted UI value is the theme choice
  (`se-admin.theme` in `localStorage`); do not add another without a spec change.
- Copy is for staff: plain, specific, no marketing tone
  ([design language](../../../specs/design-system/design-language.md)).

## Expected output

UI that uses tokens only, reuses components, works in both themes, and has its
documentation entry and tests.

## References

- [DESIGN.md](../../../DESIGN.md),
  [`specs/design-system.md`](../../../specs/design-system.md),
  [reviewer agent](../../agents/reviewer.md)
