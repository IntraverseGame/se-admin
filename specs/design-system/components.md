# Components

Part of the [design system](../design-system.md).

## Purpose

The catalogue of `src/shared/ui`: each component's Base UI primitive, variants,
sizes, states, and do and don't. A new component has an entry here in the same
change that adds it.

## Scope

Status per entry: **implemented** (in `src/shared/ui` today: Button, Card,
Badge, Input, Tooltip, ConfirmDialog) or **planned** (guidance for the first
feature that needs it, not existing code). The catalogue starts small; reuse
before adding. The navigation, top bar, and shell are part of `src/app/shell`;
the theme toggle is the `preferences` module's presentation (`ThemeToggle`).
Both are described in [layout and patterns](./layout-and-patterns.md).

## Conventions

- A component is a function component in its own file, kebab-case
  (`button.tsx`), named export, props as a `type`, `className` accepted and
  merged with `cn()` (`clsx` plus `tailwind-merge`).
- Variants and sizes use `class-variance-authority` (`cva`). Variant names are
  the ones below; do not invent synonyms.
- Primitives come from `@base-ui/react`; a component adds styling and a stable
  API, not behavior Base UI already has.
- Styling is token utilities only ([tokens](./tokens.md)).
- States every interactive component handles: default, hover, `focus-visible`
  (ring), disabled, and where relevant loading and invalid. Disabled controls
  stay legible.
- Icons come from `lucide-react`, sized 16 px (14 px in dense controls), with
  `aria-hidden` when decorative.
- A component holds no data fetching and no business logic.
- Each has a component test (by role and name) and is checked in both themes.

## Catalogue

| Component     | Primitive (Base UI)   | Variants and sizes                                                                              | Status      |
| ------------- | --------------------- | ----------------------------------------------------------------------------------------------- | ----------- |
| Button        | `Button`              | `default` (primary), `secondary`, `outline`, `ghost`, `destructive`, `link`; `sm`, `md`, `icon` | implemented |
| Badge         | none (span)           | tones: `green`, `amber`, `red`, `blue`, `violet`, `gray`                                        | implemented |
| Card          | none (div)            | `Card`, `CardHeader`, `CardTitle`, `CardContent`, `CardFooter`                                  | implemented |
| Input         | `Input`               | `md`; invalid state                                                                             | implemented |
| Field         | `Field`               | label, description, error, required mark                                                        | planned     |
| Checkbox      | `Checkbox`            | `md`                                                                                            | planned     |
| Switch        | `Switch`              | `md`                                                                                            | planned     |
| Select        | `Select`              | `md`                                                                                            | planned     |
| Tabs          | `Tabs`                | `default`, `pill` (period switch)                                                               | planned     |
| ConfirmDialog | `AlertDialog`         | destructive confirmation naming its target                                                      | implemented |
| Dialog        | `Dialog`              | `default`                                                                                       | planned     |
| Popover       | `Popover`             | `default`                                                                                       | planned     |
| Tooltip       | `Tooltip`             | `default`                                                                                       | implemented |
| Menu          | `Menu`                | `default`; items, separators, destructive item                                                  | planned     |
| Toast         | `Toast`               | `default`, `success`, `error`                                                                   | planned     |
| Skeleton      | none (div)            | `line`, `block`                                                                                 | planned     |
| Table         | none (semantic table) | header, row, cell, sortable header, selected row                                                | planned     |
| TickMeter     | none (`meter` role)   | green, yellow, red by fill                                                                      | planned     |
| Heatmap       | none (SVG or grid)    | five intensity steps                                                                            | planned     |

## Button

Sizes: `md` 32 px high with 14 px side padding, `sm` 28 px, `icon` 32 px square;
13 px / 20 px text, weight 500, `--radius-md`. Primary uses `--primary` and
`--primary-foreground`; one per view. `outline` has a `--input` border and
`--card` fill. `destructive` uses `--destructive` and is used for the confirming
button of a destructive dialog. Loading shows a spinner and keeps the label,
sets `aria-busy`, and ignores clicks.

- Do: a verb label; an icon only when it adds meaning; an `aria-label` on `icon`
  buttons.
- Don't: two primary buttons in one view; a button that navigates (use a link);
  a disabled button with no explanation nearby.

## Badge

A status pill uses a tone pair (`--tone-*` and `-foreground`), small uppercase
or sentence-case text, and an icon or a word that carries the meaning.

- Do: map one meaning to one tone across the app (for example active → green,
  pending → amber, suspended → red).
- Don't: use a badge as a button; rely on the tone alone.

## Card

A surface of `--card` with a 1 px `--border` and `--radius-xl` (14 px). No
shadow. Padding is 20 px ([tokens](./tokens.md#spacing)). A KPI card is a
pattern built from Card, see
[layout and patterns](./layout-and-patterns.md#kpi-card-planned).

## Input

A native `input` through Base UI's `Input`: `--input` border, `--card` fill,
`--radius-md`, a `--ring` focus ring, a muted placeholder
(`--subtle-foreground`). Invalid sets `aria-invalid` and the `--destructive`
border; the message is wired with `aria-describedby`. Always used inside a
labelled field.

## ConfirmDialog

The destructive confirmation of the
[patterns](./layout-and-patterns.md#dialogs-and-confirmations): it takes the
action's verb, the target's name, and the consequence; the cancel button holds
the initial focus; the confirming button repeats the verb in the destructive
variant.

## Inline code

A base style, not a component: `src/styles/index.css` styles every `code`
element that is not inside a `pre` (`:not(pre) > code`) in `@layer base`, so a
path, a command, or an identifier in running text reads as code. It has a 1 px
`--border`, a `--muted` fill, `--radius-sm`, padding of 2 px by 6 px,
`--font-mono` (Geist Mono) at 0.8125 em, a line height of 1.4, `--foreground`
text, and does not wrap. Code blocks (`pre > code`) keep their own surface and
are not styled by it. Use a plain `code` element; do not add a class or a
wrapper component. The home page placeholder is a worked example.

## Adding a component

1. Check this table and `src/shared/ui` for something to compose.
2. Write the entry here: primitive, variants, sizes, states, do and don't.
3. Implement it with tokens only, a test, and both themes checked.
4. Run `pnpm check:design`.

## Security

Components never render server text as HTML. A link component takes a URL
through the safe-URL helper.

## References

- [Tokens](./tokens.md),
  [Accessibility and motion](./accessibility-and-motion.md),
  [`.ai/skills/design-system`](../../.ai/skills/design-system/SKILL.md)
