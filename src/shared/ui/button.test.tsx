import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button, buttonVariants } from "./button.tsx";

describe("Button", () => {
  it("is a button the keyboard and the pointer can press", async () => {
    const onClick = vi.fn<() => void>();
    render(<Button onClick={onClick}>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    const user = userEvent.setup();
    await user.click(button);
    button.focus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it("does not submit a form unless asked to", () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
  });

  it("does nothing when disabled", async () => {
    const onClick = vi.fn<() => void>();
    render(
      <Button
        disabled
        onClick={onClick}
      >
        Save
      </Button>,
    );
    await userEvent.setup().click(screen.getByRole("button"));
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("styles each variant and size from tokens", () => {
    expect(buttonVariants({ variant: "primary" })).toContain("bg-primary");
    expect(buttonVariants({ variant: "destructive" })).toContain(
      "bg-destructive",
    );
    expect(buttonVariants({ variant: "outline" })).toContain("border-input");
    expect(buttonVariants({ size: "icon" })).toContain("size-8");
    expect(buttonVariants({})).toContain("h-8");
  });

  it("lets the caller's class override a default utility", () => {
    render(<Button className="h-12">Tall</Button>);
    const classes = screen.getByRole("button").className;
    expect(classes).toContain("h-12");
    expect(classes).not.toContain("h-8");
  });
});
