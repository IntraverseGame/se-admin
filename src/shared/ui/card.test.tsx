import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Card, CardBody, CardHeader, CardTitle } from "./card.tsx";

describe("Card", () => {
  it("composes a titled section", () => {
    render(
      <Card aria-label="Revenue">
        <CardHeader>
          <CardTitle>Revenue</CardTitle>
        </CardHeader>
        <CardBody>Body text</CardBody>
      </Card>,
    );
    expect(screen.getByRole("region", { name: "Revenue" })).toHaveClass(
      "rounded-xl",
      "bg-card",
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Revenue" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Body text")).toHaveClass("p-5");
  });
});
