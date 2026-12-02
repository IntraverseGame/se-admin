import { describe, expect, it } from "vitest";

import { createQueryClient } from "./query-client.ts";

describe("createQueryClient", () => {
  const options = createQueryClient().getDefaultOptions();
  const retry = options.queries?.retry as (
    count: number,
    error: unknown,
  ) => boolean;

  it("does not retry a 4xx", () => {
    expect(retry(0, { status: 403 })).toBe(false);
    expect(retry(0, { status: 404 })).toBe(false);
  });

  it("retries a 5xx or an unknown failure twice", () => {
    expect(retry(0, { status: 503 })).toBe(true);
    expect(retry(1, new Error("network"))).toBe(true);
    expect(retry(2, new Error("network"))).toBe(false);
  });

  it("never retries a mutation", () => {
    expect(options.mutations?.retry).toBe(false);
  });
});
