# Layout and patterns

Part of the [design system](../design-system.md).

## Purpose

The page structure and the recurring patterns (shell, sidebar, top bar, page
card, KPI card, tables, forms, dialogs, toasts) so screens look and behave
alike.

## Scope

The layout and spacing below were measured on the reference ("Lighten", at a
1440 × 900 viewport) and are the contract: a screen that departs from them needs
the designer's agreement and a change to this file.

**Implemented (foundation):** the app shell (top bar, icon rail, grouped
navigation panel, page card), the skip link, the theme toggle (from the
`preferences` module), and the base components. The router shows one placeholder
index route and a not-found route.

**Planned (patterns to follow when a feature is built):** the KPI card, tables,
forms, toasts, the notifications bell, and the top bar's primary button.

## App shell

```text
┌────────────────────────────────────────────────────────────┐
│ top bar 48 px: toggle · title … bell · theme · primary btn │  sticky
├──┬───────────┬─────────────────────────────────────────────┤
│  │           │ page card                                   │
│ra│ navigation│  px 32 · pt 40 · pb 32                      │
│il│ panel     │  ┌ title 20/28 ───────────────────────────┐ │
│48│ 256       │  │ content, 20 px below the title         │ │
└──┴───────────┴─────────────────────────────────────────────┘
   frame: 8 px padding, 8 px between rail, panel, and page card
```

| Part       | Metrics                                                                                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Canvas     | `--background`; the body font is 16 px / 24 px                                                                                                                            |
| Top bar    | sticky, 48 px high, `px-3.5` (14 px), `gap-1.5` (6 px), `--background` at 75% with a backdrop blur, no border; buttons are 32 × 32 with `--radius-md`                     |
| Frame      | below the top bar: `px-2 pb-2` (8 px) and `gap-2` (8 px) between the rail, the panel, and the page card                                                                   |
| Icon rail  | 48 px wide, sticky below the top bar, full remaining height, `--radius-xl` (14 px), 1 px border, `--sidebar`, `p-1.5`; items are 36 × 36 with `--radius-lg`, tooltips     |
| Nav panel  | 256 px wide, sticky, `--radius-xl`, 1 px border, `--sidebar`, `p-2`; scrolls inside; collapses from the top bar toggle; below `md` it is a fixed overlay, closed at first |
| Page card  | fills the rest, `--radius-xl`, 1 px `--border`, `--surface`, `px-8 pt-10 pb-8` (`px-4 pt-6` below `md`)                                                                   |
| Page title | 20 px / 28 px, weight 500, 20 px above the first content row                                                                                                              |
| Card       | `--card`, `--radius-xl`, 1 px `--border`, `p-5`; cards in a grid use `gap-4` (16 px)                                                                                      |

Landmarks: `header` (top bar), two `aside` regions labelled "Sections" (rail)
and "Primary" (panel), and `main`. A "skip to content" link is the first
focusable element.

## Navigation

- **Panel group label:** 11 px / 16 px, weight 500, uppercase, tracking 0.04 em,
  `--muted-foreground`, `px-2.5 pb-1.5`. Groups are 20 px apart.
- **Panel item:** 36 px high, `px-2.5`, `gap-2.5`, 14 px / 22 px, `--radius-lg`,
  an icon of 16 px, rows 2 px apart (a 38 px pitch). The current item has
  `--sidebar-accent` and weight 500 and `aria-current="page"`; others are
  `--muted-foreground` and gain `--sidebar-accent` on hover. An optional count
  sits at the end of the row.
- **Rail item:** the same destinations as icons with a tooltip and an accessible
  name; the current one is highlighted the same way.
- **Groups now:** one group, "Core", with "Home". A feature adds its item (and
  its group, when it is the first of a kind) in the same change as its route;
  the proposed groups are in [admin-app](../admin-app.md#navigation-groups).
- The bottom of the rail holds the signed-in staff identity and the panel's end
  holds sign out; both are planned with the staff session.

## Top bar

Implemented: navigation toggle, product name, spacer, theme toggle. Planned: a
notifications bell and at most one primary button (`h-8`, `px-3.5`, 13 px / 20
px, weight 500, `--radius-md`), in this order: toggle, title, spacer, bell,
theme toggle, primary button.

## Page card

One large rounded card holds the page. Inside: a page header (title,
description, actions) and the content in a vertical rhythm of 16 to 20 px. Pages
never nest a card inside a card more than one level; use dividers instead.

## KPI card (planned)

A card (`p-5`, `--radius-xl`): an uppercase 11 px / 16 px label (weight 500)
with a 16 px icon, a value line at 14 px / 22 px weight 500 as `a / b (pct)`
with the percentage in `--muted-foreground`, a
[tick meter](./data-visualization.md#tick-meter) coloured by fill, and a footer
link (for example "Next invoice"). The whole card is not a link; the footer is.
Cards sit in a grid of three with `gap-4`; a card is about 335 × 153 px on the
reference.

## Tables (planned)

Semantic `table` with a sticky header, 13 px (`control`) or 14 px (`body`) text,
tabular numerals, a hairline row divider, hover and selected rows on
`--accent`/`--muted`. Sorting, paging, and filtering are server-side once the
contract defines them; the state lives in the route search. Sortable headers are
buttons with `aria-sort`. Row actions use a menu with an accessible name. Empty
and error states follow
[design language](./design-language.md#empty-loading-and-error-states). Long
text truncates with the full value on focus and in a tooltip. Selecting rows
announces the count.

## Forms (planned)

TanStack Form. Label above the control (`Field`), helper text below, an error
below it, and `aria-invalid` plus `aria-describedby` wiring. Required is marked
in the label. Validate on blur and on submit; show a summary above the form on
submit failure and move focus to it. A submit button shows loading and blocks
double submission. Never keep a secret in form state after submit. Autofill and
paste are not disabled.

## Dialogs and confirmations

The confirm dialog is implemented; other dialogs are planned.

Base UI `Dialog`; focus moves in, is trapped, and returns on close; Escape
closes unless an action is in flight. A **destructive confirmation** uses
`AlertDialog`: the title names the action and target ("Suspend account 1042?"),
the body states the consequence and whether it can be undone, the cancel button
is the default focus, and the confirming button repeats the verb and uses the
destructive variant. It sends an idempotency key
([security](../security/browser-and-data.md#destructive-actions)).

## Toasts (planned)

Short, for results of an action ("Account suspended"). They announce politely
(`role="status"`), stay until dismissed or for at least five seconds, never
carry the only copy of important information, and never contain secrets or
personal data. Errors that need action are inline, not toasts.

## Responsive behavior

Mobile-first; breakpoints are Tailwind's. Below `md` the sidebar is a drawer and
tables scroll horizontally inside their card, with the first column sticky.

## Security

Patterns never render server strings as HTML. The signed-in identity shown is
minimal. Confirmation and idempotency rules are in
[security](../security/browser-and-data.md#destructive-actions).

## References

- [Components](./components.md), [Tokens](./tokens.md),
  [Accessibility and motion](./accessibility-and-motion.md),
  [admin-app](../admin-app.md)
