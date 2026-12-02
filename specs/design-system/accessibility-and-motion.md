# Accessibility and motion

Part of the [design system](../design-system.md).

## Purpose

Make the panel usable by every member of staff, with any input method and in
either theme, and keep motion calm.

## Scope

Applies to every screen and component. Status: the rules are binding now; the
automated checks beyond component tests (an end-to-end accessibility pass) are
planned.

## Standard

WCAG 2.2 level AA is the floor.

## Contrast

Normal text 4.5:1, large text and UI boundaries (control borders, focus ring,
meter and chart marks) 3:1, against the token they sit on, in **both** themes.
`--subtle-foreground` is for non-essential text only. Dark is not derived by
inversion: each pair is checked separately.

## Colour is never the only signal

Status, charts, meters, and validation add an icon, a word, a shape, or a sign.
A change in the tone of a pill is accompanied by its text.

## Focus

- A visible focus ring on every interactive element: `focus-visible` with
  `--ring`, 2 px, offset 2 px, 3:1 against its surroundings. Never remove the
  outline without a replacement.
- Focus order follows reading order. A skip link is first. Opening a dialog
  moves focus in and closing returns it to the trigger. After a route change,
  focus moves to the page title.
- No keyboard trap, except the intentional trap inside a modal dialog.

## Keyboard

Every action works from the keyboard. Native elements first (`button`, `a`,
`input`); Base UI supplies the patterns for menus, tabs, dialogs, selects, and
the like (arrow keys, Home and End, Escape, type-ahead). Custom widgets follow
the WAI-ARIA Authoring Practices. Shortcuts, if added, are documented and do not
fire while typing in a field.

## Names, roles, and live regions

- Every control has an accessible name; icon-only buttons have `aria-label`.
- Landmarks: one `main`, `nav` with a label, `header`.
- Headings are in order, one `h1` per page.
- Loading uses `aria-busy`; results of actions use `role="status"`; errors that
  block use `role="alert"`, sparingly.
- Tables are semantic, with `scope` on headers and `aria-sort`.
- Charts and the heatmap have a summary and a table alternative
  ([data visualization](./data-visualization.md)).

## Targets and spacing

The interface is dense, so controls may be small with a mouse. Where it matters
(touch layouts below `md`, row actions, toggles, dialog buttons), the hit area
is at least 44 px, using padding rather than visible size. WCAG 2.2's 24 px
minimum is the floor everywhere.

## Motion

- Motion explains a change (a panel opening, a toast in) and lasts 100 to 200 ms
  with an ease-out curve. No parallax, no looping decoration.
- Transitions are written with `motion-safe:`; with
  `prefers-reduced-motion: reduce` they are removed or become instant, and no
  information is lost.
- Nothing flashes more than three times a second.
- Skeleton shimmer is static under reduced motion.

## Theme parity

Light and dark have the same structure, hierarchy, and affordances. A screenshot
or test in one is not evidence for the other. `system` follows the OS and
updates live. The pre-paint theme script prevents a flash of the wrong theme.

## Testing

Component tests query by role and name, so a missing name fails the test. Checks
to run by hand for a new component: keyboard-only use, a screen reader pass on
one main flow, 200% zoom and 320 px width without loss, forced colors sanity,
both themes.

## Security

Accessible names and live regions never include secrets or personal data beyond
what the visible text already shows.

## References

- [Tokens](./tokens.md), [Components](./components.md),
  [WCAG 2.2](https://www.w3.org/TR/WCAG22/),
  [WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/)
