import { describe, expect, it } from "vitest";

import { cn } from "./cn.ts";

const enabled = (flag: boolean) => cn("a", flag && "c", undefined, null, "b");

describe("cn", () => {
  it("joins class names and drops falsy values", () => {
    expect(enabled(false)).toBe("a b");
    expect(enabled(true)).toBe("a c b");
  });

  it("lets a later Tailwind utility win over an earlier conflicting one", () => {
    expect(cn("px-2 text-sm", "px-4")).toBe("text-sm px-4");
  });

  it("keeps non-conflicting utilities", () => {
    expect(cn("rounded-md border", "bg-card")).toBe(
      "rounded-md border bg-card",
    );
  });
});
