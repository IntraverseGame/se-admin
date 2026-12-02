# Design language

Part of the [design system](../design-system.md).

## Purpose

State what the interface should feel like, so a decision with no rule has a
principle to fall back on.

## The look

"Warm paper", read from the Lighten dashboard preview of shadcnadmin.com:

- a warm off-white **canvas** (`--background`), with a slightly lighter
  **surface** (`--surface`) for the sidebar and chrome;
- one large **page card** with rounded corners (`--radius`, `0.625rem`) holding
  the content;
- **hairline borders** (`--border`) instead of shadows; shadows are rare and
  small, for floating layers only;
- a **compact type scale** (see [tokens](./tokens.md#type-scale)); labels are
  small and uppercase, values are large and plain;
- **restrained colour**: a near-black primary, a green accent for positive and
  progress, an orange chart line, and tone pairs for status pills;
- charts and a heatmap that are quiet: thin lines, no gridline noise.

## Principles

1. **Calm.** No decoration for its own sake. Motion only to explain a change.
2. **Dense.** Staff scan data. Prefer a table to a grid of cards for tabular
   data; keep paddings small and consistent.
3. **Warm paper.** Warm neutrals only. No pure white, no pure black, no cold
   greys.
4. **Restraint.** Colour carries meaning (status, the accent, a series). If
   everything is coloured, nothing is.
5. **Plain voice.** See below.
6. **Parity.** Light and dark are twins, and both are checked.

## Voice and microcopy

The reader is a member of staff in the middle of a task, possibly under
pressure. Write for them.

- Say what happened, then what to do. "Could not load players. Try again."
- Specific over general. Name the object: "Suspend account 1042?" not "Are you
  sure?".
- Sentence case everywhere, except the small uppercase section labels, which are
  styled uppercase by CSS, not typed in capitals.
- Verbs on buttons: "Suspend account", "Export CSV". Never "OK" or "Submit" when
  a verb is available.
- No exclamation marks, no jokes, no marketing words, no emoji.
- Numbers and units are exact and formatted by `Intl` (see
  [data visualization](./data-visualization.md#number-formatting)).
- Never put a secret, a token, or personal data in a message. Show an identifier
  rather than a name where the name is not needed.

## Empty, loading, and error states

Every screen defines all four states from the shared patterns.

| State     | Pattern                                                                                         |
| --------- | ----------------------------------------------------------------------------------------------- |
| Loading   | Skeletons that keep the layout stable; a spinner only for an action. Announce with `aria-busy`. |
| Empty     | A short title, one line of why, and the next action if there is one. No illustration needed.    |
| Error     | What failed, whether it is safe to retry, a retry control, and a reference id when one exists.  |
| Forbidden | "You do not have access to this." plus whom to ask. Never reveal that a hidden thing exists.    |

Destructive confirmations name the target and the consequence, and the
confirming button repeats the verb ("Suspend account").

## Security

Copy never reveals internals: no stack traces, hostnames, or raw server
messages. See [security](../security/browser-and-data.md#data-handling).

## References

- [Tokens](./tokens.md), [Layout and patterns](./layout-and-patterns.md),
  [DESIGN.md](../../DESIGN.md)
