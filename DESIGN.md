# Design

`se-admin` has one design language, **warm paper**, and one rule for applying
it: **tokens only**. This file is the entry point. The full material lives in
[`specs/design-system.md`](./specs/design-system.md) and the chunks it lists.

## What the language is

A calm, dense, restrained interface for people who work in it all day. A warm
off-white canvas carries one large rounded page card. Structure comes from
hairline borders and a compact type scale, not from shadows, fills, or colour.
Colour is rare and means something: a green accent, an orange chart line, and
small status pills. Dark mode is a first-class twin, not an inversion.

The reference for the look is the "Lighten" analytics dashboard of
shadcnadmin.com (a sidebar with small uppercase section labels, KPI cards with
dotted tick meters, a GitHub-style heatmap, line and bar charts with period
switches). We match its look and nothing of its code. The typeface is Geist and
Geist Mono, self-hosted: no remote font, because the Content Security Policy
allows none.

## Principles

1. **Calm.** Quiet surfaces, no decoration for its own sake, motion only to
   explain a change.
2. **Dense.** Staff scan a lot of data. Compact type and spacing, tables over
   cards where the data is tabular.
3. **Warm paper.** Warm neutrals, hairline borders, a large rounded page card on
   a canvas.
4. **Restraint.** Colour is for meaning (status, the one accent, chart series).
   Never colour alone.
5. **Plain voice.** Short, specific copy for staff. Say what happened and what
   to do. No marketing tone.
6. **Parity.** Every screen works in light and dark, on keyboard and pointer, at
   AA contrast.

## The rules

- Style with semantic tokens (`bg-card`, `text-muted-foreground`,
  `border-border`). Colour literals live only in `src/styles/tokens.css`. No
  Tailwind palette classes, no arbitrary colour values, no colour in inline
  styles.
- Reuse `src/shared/ui` before adding a component, and document a new one in
  `specs/design-system/components.md` in the same change.
- Base UI for primitives, Tailwind CSS v4 for styling, `lucide-react` for icons.
  A new UI library or icon set needs an ADR.
- Inline code is a base style, not a component: write a plain `code` element and
  it gets a quiet chip in Geist Mono
  ([components](./specs/design-system/components.md#inline-code)).
- Check every change in light and dark.

Decision:
[ADR-008](./decisions/ADR-008-design-language-and-token-only-styling.md).
Enforcement: `pnpm check:design`, and review. Agent procedure: the
[`design-system`](./.ai/skills/design-system/SKILL.md) skill.

## Where everything lives

| You want...                                          | Read                                                                               |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------- |
| the hub and how the chunks fit                       | [`specs/design-system.md`](./specs/design-system.md)                               |
| principles, voice, microcopy, empty and error states | [`design-language.md`](./specs/design-system/design-language.md)                   |
| every token, light and dark, with usage rules        | [`tokens.md`](./specs/design-system/tokens.md)                                     |
| the component catalogue                              | [`components.md`](./specs/design-system/components.md)                             |
| charts, tick meters, the heatmap, number formats     | [`data-visualization.md`](./specs/design-system/data-visualization.md)             |
| the app shell, page card, KPI card, tables, forms    | [`layout-and-patterns.md`](./specs/design-system/layout-and-patterns.md)           |
| accessibility, focus, keyboard, motion               | [`accessibility-and-motion.md`](./specs/design-system/accessibility-and-motion.md) |
| the code                                             | `src/styles/tokens.css`, `src/shared/ui/`                                          |
