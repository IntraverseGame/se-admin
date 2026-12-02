---
description: The design language in brief: principles, token rules, component rules, and where the full material lives. Read before any UI change.
last-verified: 2026-12-02 (initial scaffold)
---

# Design

Entry point: [DESIGN.md](../../DESIGN.md). Full material:
[`specs/design-system.md`](../../specs/design-system.md) and its chunks. Skill:
[design-system](../skills/design-system/SKILL.md). Decision:
[ADR-008](../../decisions/ADR-008-design-language-and-token-only-styling.md).

## The language

"Warm paper": a warm off-white canvas, hairline borders, a compact type scale,
restrained colour (green accent, orange chart line), calm and dense. Light and
dark have parity. The typeface is Geist and Geist Mono, self-hosted (variable, upright and
italic); no remote font.

## Rules an agent must hold

- Tokens only. Colour literals live in `src/styles/tokens.css` and
  nowhere else. No Tailwind palette classes, no arbitrary colour values, no
  colour in inline styles. Utilities are semantic: `bg-card`,
  `text-muted-foreground`, `border-border`, tone pairs for status pills.
- Reuse `src/shared/ui` first (the design-system components; a feature-specific
  component lives in its module's `presentation/`); a new component is documented in
  `specs/design-system/components.md` in the same change.
- Charts use `chart-1..5` in order; meaning is never colour alone; a table is the
  accessible alternative.
- Check both themes; visible focus ring; keyboard path; AA contrast; reduced
  motion honored.
- Icons only from `lucide-react`; a new UI library or icon set needs an ADR.
- The theme choice (`se-admin.theme`) is the only persisted UI value.

## Enforcement

`pnpm check:design` (`tools/check-design-rules.ts`, plus stylelint's colour
rules outside `tokens.css`).
