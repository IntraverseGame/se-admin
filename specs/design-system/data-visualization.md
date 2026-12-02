# Data visualization

Part of the [design system](../design-system.md).

## Purpose

Rules for charts, meters, and the heatmap so that data reads quickly, in both
themes, for everyone.

## Scope

Charts use TanStack Charts (`@tanstack/charts`, imported from
`@tanstack/charts/react`; [ADR-002](../../decisions/ADR-002-ui-stack.md)). The
tick meter and the heatmap are our own small components.

**Status: planned. Nothing in this file is built yet.** It is guidance for the
first feature that shows a chart, meter, or heatmap, and the rules bind from
that first use. The first such feature adds the component and its catalogue
entry.

## Colour and series

- Series use the chart tokens in order: `--chart-1` green, `--chart-2` orange,
  `--chart-3` foreground, `--chart-4` yellow, `--chart-5` violet. A chart with
  more than five series is the wrong chart: aggregate or split it.
- One series is `--chart-1` unless it is the highlight of a comparison; the
  Lighten reference draws its main line in orange, so a single trend line may
  use `--chart-2`. Choose one per chart type and keep it everywhere.
- Meaning is **never colour alone**: add a label, a marker shape, a dash
  pattern, or a direct label. A positive or negative change also carries a sign
  or an arrow.
- Gridlines are `--border`, axes and labels `--subtle-foreground` (check
  contrast), the plot background transparent on `--card`.

## Line and bar charts

- Period switches are tabs: `All`, `7d`, `1m`, `6m`, `1y`. The selection is part
  of the route search so a view can be shared.
- Lines are thin (1.5 to 2 px) with no area fill unless it adds meaning; bars
  have a small radius and a gap.
- Axes: few ticks, no axis titles when the card title says it, units in the
  label. Y starts at zero for bars; a line may start elsewhere if the axis says
  so.
- Tooltip: shows the exact value with its unit and the period, follows the
  keyboard focus as well as the pointer, and is a `--popover` surface.
- Every chart has a title, a short text summary (`aria-describedby`), and a
  table alternative reachable from the chart ("View as table"), using the same
  data in a semantic table.
- Loading shows a skeleton of the plot area; empty says why there is no data; an
  error follows the shared error state.

## Tick meter

A row of small dots or ticks that fills to a ratio (the Lighten KPI cards).
Rendered as `role="meter"` with `aria-valuenow`, `aria-valuemin`,
`aria-valuemax`, and a text value beside it. The filled ticks are `--green`
below 70%, `--yellow` from 70% to below 90%, and `--red` from 90% (the
thresholds are props, defaulting to these). The empty ticks use `--track`.
Because colour is not enough, the numeric value is always visible.

## Heatmap

A GitHub-style grid of days by weeks with five intensity steps built from
`--green` over `--track`, a legend ("Less" to "More"), a peak readout, and a
range switch. Each cell has an accessible name with its date and value; the grid
is keyboard navigable by arrow keys, and a table alternative exists.

## Number formatting

- Use `Intl.NumberFormat` with the staff locale; never concatenate formatting by
  hand.
- Counts use grouping; large values may use compact notation (`1.2M`) with the
  exact value in the tooltip and table.
- Percentages show at most one decimal; ratios in a KPI read `a / b (pct)`.
- **Money is never a JS `number`.** Amounts are strings or `bigint` in base
  units, formatted from the base unit and the currency's exponent with an
  explicit rounding mode; a chart may plot a derived number for the picture
  only, and the table and tooltip show the exact amount.
- Dates and times are shown in an explicit zone (UTC by default for operations),
  with the zone named where it could be misread.
- Missing values are an em dash, never `0` or `NaN`.

## Security

Chart data is server data: labels and tooltips render as text, never as HTML.
Exports (CSV) neutralize formula injection (see
[security](../security/browser-and-data.md#data-handling)). No chart loads a
remote asset.

## References

- [Tokens](./tokens.md), [Layout and patterns](./layout-and-patterns.md),
  [Accessibility and motion](./accessibility-and-motion.md)
