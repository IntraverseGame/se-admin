# Tokens

Part of the [design system](../design-system.md).

## Purpose

Name every colour, radius, spacing step, and type size the app may use, with its
light and dark value, so that no screen needs a literal.

## Scope

The tokens are defined in `src/styles/tokens.css`: light under `:root`, dark
under `.dark`, with the same names. Tailwind maps them to utilities (`bg-card`,
`text-muted-foreground`, `border-border`, `ring-ring`) through `@theme inline`
in `src/styles/index.css`, and switches the default palette off, so a palette
class does not exist. **Where this file lists a value, `tokens.css` must match
it**; the file and this table are changed together, and the dark values meet the
contrast rules below.

## Colour tokens

| Token                  | Light     | Dark      | Use                                          |
| ---------------------- | --------- | --------- | -------------------------------------------- |
| `--background`         | `#f1f0ec` | `#0f0f0e` | the canvas behind the page card              |
| `--surface`            | `#f8f7f4` | `#161514` | sidebar and chrome                           |
| `--foreground`         | `#1c1b19` | `#edebe7` | body text                                    |
| `--card`               | `#fcfbf9` | `#1b1a19` | the page card and cards                      |
| `--popover`            | `#fdfcfb` | `#201f1d` | menus, popovers, dialogs                     |
| `--primary`            | `#1c1b19` | `#edebe7` | primary button, strongest emphasis           |
| `--primary-foreground` | `#fdfcfb` | `#161514` | text on `--primary`                          |
| `--secondary`          | `#efede9` | `#252422` | secondary button fill                        |
| `--muted`              | `#eeece8` | `#252422` | quiet fills (skeleton, selected row, code)   |
| `--muted-foreground`   | `#6f6b65` | `#a6a19a` | secondary text                               |
| `--subtle-foreground`  | `#8a857e` | `#8d8881` | tertiary text, placeholders, axis labels     |
| `--accent`             | `#edebe7` | `#2a2927` | hover and active fill of rows and menu items |
| `--destructive`        | `#d23f3f` | `#f07470` | destructive actions and errors               |
| `--success`            | `#23885a` | `#5fcf92` | positive status text and icons               |
| `--warning`            | `#a86f06` | `#eec05a` | caution status text and icons                |
| `--info`               | `#3266d1` | `#84a8f2` | informational status text and icons          |
| `--border`             | `#e8e5e0` | `#292826` | hairline borders and dividers                |
| `--input`              | `#e1ded8` | `#34322f` | the border of form controls                  |
| `--ring`               | `#8a857e` | `#8d8881` | the focus ring                               |
| `--track`              | `#dedbd5` | `#353330` | the empty part of a meter or progress track  |

**Palette** (raw hues, used only through the tokens below and in charts):
`--green #3ca66c`, `--orange #e8853b`, `--yellow #e8bd2a`, `--red #e2474e`,
`--violet #7454d8` in light; in dark: `--green #4fc283`, `--orange #f0954f`,
`--yellow #eec443`, `--red #f06a6f`, `--violet #9a80ee`. `--chart-3` is
`#edebe7` in dark.

**Chart series:** `--chart-1` green, `--chart-2` orange, `--chart-3` the
foreground colour, `--chart-4` yellow, `--chart-5` violet.

**Tone pairs** (status pills and tags): `--tone-green`, `--tone-amber`,
`--tone-red`, `--tone-blue`, `--tone-violet`, `--tone-gray`, each with a
`-foreground` partner (`--tone-green-foreground` and so on). The background is a
pale tint in light and a 14% alpha tint of the hue in dark; the foreground is
chosen to meet AA on its own background. Values: light `--tone-green #e5f4eb` /
`#1d7346`, amber `#fbf0d6` / `#855300`, red `#fbe7e6` / `#b2302f`, blue
`#e8effc` / `#2a56b4`, violet `#efeafc` / `#5b3cc0`, gray `#efede9` / `#57534d`;
dark: green `#4fc28324` / `#7fd9a7`, amber `#eec44324` / `#f0cd6e`, red
`#f06a6f24` / `#f59a9c`, blue `#84a8f224` / `#a9c2f6`, violet `#9a80ee29` /
`#bba9f5`, gray `#ffffff12` / `#c2bdb6`.

**Sidebar:** `--sidebar`, `--sidebar-foreground`, `--sidebar-border`,
`--sidebar-accent`, `--sidebar-accent-foreground`, `--sidebar-ring` follow
`--surface`, `--foreground`, `--border`, `--accent`, `--foreground`, and
`--ring`.

## Semantic usage rules

1. Pick a token by **role**, not by look: `text-muted-foreground` for secondary
   text, never a grey that looks right.
2. Text on `--background`, `--card`, `--surface`, and `--popover` is
   `--foreground`, `--muted-foreground`, or `--subtle-foreground`. Use
   `--subtle-foreground` only for text that is not required to read (axis
   labels, placeholders) and check its contrast.
3. Borders are `--border`; a form control's border is `--input`; focus is
   `--ring`. Dividers are one pixel.
4. Status colour (`--success`, `--warning`, `--destructive`, `--info`) is paired
   with an icon or a word. Pills use a tone pair.
5. `--primary` is the one strongest action per view.
6. The palette hues (`--green` and so on) appear in charts and meters only; UI
   chrome never uses them directly.
7. Never use a token for a purpose its name does not say. A missing role is a
   new token, proposed here with both values, not a literal.

## Radius

`--radius: 0.625rem` (10 px), the base. Derived: `--radius-sm`
(`calc(var(--radius) - 4px)`, 6 px, badges and small controls), `--radius-md`
(`calc(var(--radius) - 2px)`, 8 px, buttons and inputs), `--radius-lg`
(`--radius`, 10 px, navigation rows and rail items), `--radius-xl`
(`calc(var(--radius) + 4px)`, 14 px, the rail, the navigation panel, the page
card, cards, and dialogs), `--radius-2xl` (`calc(var(--radius) + 8px)`, 18 px,
rare). The values are those measured on the reference.

## Spacing

A 4 px base (Tailwind's scale, kept). The values below were measured on the
reference at 1440 × 900 and are the contract; the shell's own metrics are in
[layout and patterns](./layout-and-patterns.md#app-shell).

| Where                            | Value                                                                          |
| -------------------------------- | ------------------------------------------------------------------------------ |
| Frame (around rail, panel, page) | 8 px padding, 8 px gaps                                                        |
| Top bar                          | 48 px high, 14 px side padding, 6 px gaps                                      |
| Page card inset                  | 32 px sides, 40 px top, 32 px bottom (16 / 24 below `md`)                      |
| Page title to first row          | 20 px                                                                          |
| Card padding                     | 20 px                                                                          |
| Gap between cards                | 16 px                                                                          |
| Navigation row                   | 36 px high, 10 px side padding, 10 px icon gap, 2 px between rows              |
| Navigation group gap             | 20 px                                                                          |
| Group label                      | 0 10 px 6 px padding                                                           |
| Button                           | 32 px high, 14 px side padding, 6 px icon gap (28 px small, 32 px square icon) |
| Input                            | 36 px high, 12 px side padding                                                 |

## Type scale

Font family: Geist (`font-sans`, the `Geist Variable` face) and Geist Mono
(`font-mono`, `Geist Mono Variable`, for code, ids, and figures that must
align), variable weight 100 to 900, upright and italic, self-hosted from the
`@fontsource-variable/*` packages and imported once in `main.tsx`. The system
sans and monospace stacks follow as fallbacks while a font loads
(`font-display: swap`). No remote font: the files are bundled and served from
the same origin. Both families are under the SIL Open Font License 1.1.

The document font size is 16 px / 24 px; the sizes below are set per element
(measured on the reference).

| Name      | Size / line height | Weight | Use                                                               |
| --------- | ------------------ | ------ | ----------------------------------------------------------------- |
| `label`   | 11 / 16 px         | 500    | uppercase labels, tracking 0.04 em (nav groups, KPI labels)       |
| `caption` | 12 / 16 px         | 400    | helper text, axis labels, footers, small toggles                  |
| `control` | 13 / 20 px         | 500    | buttons, the top bar title                                        |
| `body`    | 14 / 22 px         | 400    | default UI text, navigation rows, card titles (500), values (500) |
| `title`   | 20 / 28 px         | 500    | page titles                                                       |

**Inline code** is a base style (`:not(pre) > code` in `@layer base`): 0.8125 em
Geist Mono, line height 1.4, `--foreground` on `--muted`, a 1 px `--input`
border (the stronger hairline), `--radius-sm`, padding 2 px by 6 px, no
wrapping; code blocks (`pre > code`) keep their own surface. See
[components](./components.md#inline-code).

Weights are 400 for text and 500 for emphasis; 600 and above are not used.
Numbers in tables and KPIs use tabular numerals (`tabular-nums`). A larger
display size is added only when a feature needs it, with a spec entry.

## Contrast rules

Normal text meets 4.5:1 and large text and UI boundaries 3:1 against the token
it sits on, in both themes. A token change is checked for every pair above.
`--subtle-foreground` on `--card` is the pair to watch.

## Security

Tokens are static CSS custom properties; none is read from a server response.

## References

- [Design language](./design-language.md), [Components](./components.md),
  [ADR-008](../../decisions/ADR-008-design-language-and-token-only-styling.md)
