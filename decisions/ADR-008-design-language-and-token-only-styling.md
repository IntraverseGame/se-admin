# ADR-008 — Design language and token-only styling

- Status: accepted
- Date: 2026-12-02

## Context

An admin panel grows by many hands, human and agent. Without a rule, colours and
components drift, dark mode breaks in places nobody checks, and accessibility
erodes. The maintainers asked for a specific look (the "warm paper" Lighten
dashboard of shadcnadmin.com) in light and dark.

## Decision

1. **One design language, "warm paper"**, documented from
   [DESIGN.md](../DESIGN.md) and
   [`specs/design-system.md`](../specs/design-system.md) with its chunks.
2. **Token-only styling.** Colour literals (hex, `rgb()`, `hsl()`, `oklch()`)
   exist only in `src/styles/tokens.css`, which defines every token for `:root`
   and `.dark`. Colour keywords (`red`, `Canvas`), `light-dark()`, colour
   functions, and arbitrary colour values are refused like literals. Tailwind's
   default palette is switched off, so only semantic token utilities exist. No
   colour, border, or shadow in an inline `style`, and no style the gate cannot
   read (held in a variable). A static asset that cannot read the page's
   variables (the SVG favicon) may hold only colour values that `tokens.css`
   defines.
3. **Reuse before adding.** `src/shared/ui` is the only place primitives are
   styled; each component has an entry in `specs/design-system/components.md`. A
   new UI library or icon set (icons come from `lucide-react`) needs an ADR.
4. **Both themes are checked** for every change; accessibility is WCAG 2.2 AA.
5. **Enforcement:** `pnpm check:design` (`tools/check-design-rules.ts` and
   stylelint's colour rules outside `tokens.css`), the `design-system` skill,
   the `designer` agent, and a **Block** in the reviewer's checklist.
6. The typeface is Geist and Geist Mono, self-hosted (ADR-002): no remote font.

## Alternatives considered

- **Guidelines without enforcement.** Rejected: they erode.
- **Allow palette classes.** Rejected: they bypass dark mode and the language.

## Consequences / tradeoffs

- A missing colour needs a token proposal, which is slower than a literal and is
  the point.
- The check must be kept in step with the Tailwind setup.

## References

- [DESIGN.md](../DESIGN.md), [ADR-002](./ADR-002-ui-stack.md),
  [`.ai/skills/design-system`](../.ai/skills/design-system/SKILL.md)

## Amendment 2026-12-02

Paths follow [ADR-010](./ADR-010-flat-single-package-layout.md): the tokens file
is `src/styles/tokens.css`, and the reusable components are in `src/shared/ui`.
The spacing and type scale in the tokens spec were corrected to the values
measured on the reference, and inline `code` has a base style (see the
components spec).
