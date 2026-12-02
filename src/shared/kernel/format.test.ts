import { describe, expect, it } from "vitest";

import {
  formatBaseUnits,
  formatCompact,
  formatCount,
  formatDateTime,
  neutralizeSpreadsheetCell,
  percentOf,
} from "./format.ts";

describe("format", () => {
  it("formats counts", () => {
    expect(formatCount(1234567)).toBe("1,234,567");
    expect(formatCompact(1200000)).toBe("1.2M");
  });

  it("formats dates in UTC", () => {
    expect(formatDateTime("2026-12-01T10:30:00Z")).toBe(
      "Dec 1, 2026, 10:30 AM UTC",
    );
  });

  it("computes a whole percent, clamped", () => {
    expect(percentOf(46, 50)).toBe(92);
    expect(percentOf(5, 0)).toBe(0);
    expect(percentOf(60, 50)).toBe(100);
  });

  it("formats base units with bigint arithmetic, beyond the safe integer range", () => {
    expect(formatBaseUnits(123456n, 2)).toBe("1,234.56");
    expect(formatBaseUnits("5", 2)).toBe("0.05");
    expect(formatBaseUnits("-5", 2)).toBe("-0.05");
    expect(formatBaseUnits("9007199254740993123", 2)).toBe(
      "90,071,992,547,409,931.23",
    );
    expect(formatBaseUnits(42n, 0)).toBe("42");
  });

  it("neutralises spreadsheet formula injection", () => {
    for (const value of ["=1+1", "+1", "-1", "@SUM(A1)", "\tx", "\rx"]) {
      expect(neutralizeSpreadsheetCell(value)).toBe(`'${value}`);
    }
    expect(neutralizeSpreadsheetCell("plain")).toBe("plain");
  });
});
