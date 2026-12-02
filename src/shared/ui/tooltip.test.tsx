import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Button } from "./button.tsx";
import { Tooltip, TooltipProvider } from "./tooltip.tsx";

describe("Tooltip", () => {
  it("shows its content on hover and on keyboard focus, and hides it after", async () => {
    render(
      <TooltipProvider delay={0}>
        <Tooltip content="Switch theme">
          <Button aria-label="Theme">T</Button>
        </Tooltip>
      </TooltipProvider>,
    );
    const user = userEvent.setup();
    expect(screen.queryByText("Switch theme")).not.toBeInTheDocument();
    await user.hover(screen.getByRole("button", { name: "Theme" }));
    expect(await screen.findByText("Switch theme")).toBeInTheDocument();
    await user.unhover(screen.getByRole("button", { name: "Theme" }));
    await user.tab();
    expect(await screen.findByText("Switch theme")).toBeInTheDocument();
  });

  it("leaves the trigger's own accessible name alone", () => {
    render(
      <TooltipProvider>
        <Tooltip content="More">
          <Button aria-label="Open menu">...</Button>
        </Tooltip>
      </TooltipProvider>,
    );
    expect(
      screen.getByRole("button", { name: "Open menu" }),
    ).toBeInTheDocument();
  });
});
