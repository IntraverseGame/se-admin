import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Badge, badgeVariants } from "./badge.tsx";

describe("Badge", () => {
  it("renders its text and defaults to the gray tone", () => {
    render(<Badge>Pending</Badge>);
    expect(screen.getByText("Pending")).toHaveClass(
      "bg-tone-gray",
      "text-tone-gray-foreground",
    );
  });

  it.each(["green", "amber", "red", "blue", "violet", "gray"] as const)(
    "pairs the %s tone background with its readable foreground",
    tone => {
      const classes = badgeVariants({ tone });
      expect(classes).toContain(`bg-tone-${tone}`);
      expect(classes).toContain(`text-tone-${tone}-foreground`);
    },
  );

  it("passes other attributes through and merges a class", () => {
    render(
      <Badge
        tone="green"
        className="ml-2"
        title="Settled"
      >
        OK
      </Badge>,
    );
    const badge = screen.getByText("OK");
    expect(badge).toHaveAttribute("title", "Settled");
    expect(badge).toHaveClass("ml-2", "bg-tone-green");
  });
});
