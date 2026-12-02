// Display formatting. Money is never a JS number (AGENTS.md): amounts arrive as
// strings of base units or as bigint, and only the final display rounds.

const integer = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const dateTime = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});
const day = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export const formatCount = (value: number): string => integer.format(value);
export const formatCompact = (value: number): string => compact.format(value);
export const formatDateTime = (iso: string): string =>
  `${dateTime.format(new Date(iso))} UTC`;
export const formatDay = (iso: string): string => day.format(new Date(iso));

/** Percent of `part` in `whole`, rounded down to a whole number, 0 when empty. */
export const percentOf = (part: number, whole: number): number =>
  whole <= 0 ? 0 : Math.min(100, Math.floor((part / whole) * 100));

/**
 * Formats an amount of base units (a bigint or an integer string) with
 * `decimals` fractional digits, using bigint arithmetic only.
 */
export const formatBaseUnits = (
  amount: bigint | string,
  decimals: number,
): string => {
  const value = typeof amount === "bigint" ? amount : BigInt(amount);
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const scale = 10n ** BigInt(decimals);
  const whole = absolute / scale;
  const fraction = (absolute % scale).toString().padStart(decimals, "0");
  const wholeText = integer.format(whole);
  const sign = negative ? "-" : "";
  return decimals === 0
    ? `${sign}${wholeText}`
    : `${sign}${wholeText}.${fraction}`;
};

/**
 * Neutralises spreadsheet formula injection in an exported cell: a value that
 * starts with `=`, `+`, `-`, `@`, tab, or carriage return is prefixed with a
 * single quote (specs/security.md).
 */
export const neutralizeSpreadsheetCell = (value: string): string =>
  /^[=+\-@\t\r]/u.test(value) ? `'${value}` : value;
