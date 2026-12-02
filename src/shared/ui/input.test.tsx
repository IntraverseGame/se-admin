import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Input, selectClassName } from "./input.tsx";

describe("Input", () => {
  it("is a labelled text box that takes typing", async () => {
    render(
      <>
        <label htmlFor="email">Email</label>
        <Input
          id="email"
          placeholder="name@example.test"
        />
      </>,
    );
    const box = screen.getByRole("textbox", { name: "Email" });
    await userEvent.setup().type(box, "hello");
    expect(box).toHaveValue("hello");
    expect(box).toHaveAttribute("placeholder", "name@example.test");
  });

  it("can be disabled", async () => {
    render(
      <Input
        aria-label="Name"
        disabled
      />,
    );
    const box = screen.getByRole("textbox", { name: "Name" });
    expect(box).toBeDisabled();
    await userEvent.setup().type(box, "x");
    expect(box).toHaveValue("");
  });

  it("merges the caller's class over the defaults", () => {
    render(
      <Input
        aria-label="Name"
        className="h-12"
      />,
    );
    const classes = screen.getByRole("textbox").className;
    expect(classes).toContain("h-12");
    expect(classes).not.toContain("h-9");
  });

  it("shares its look with a native select", () => {
    expect(selectClassName).toContain("border-input");
    expect(selectClassName).toContain("focus-visible:ring-2");
  });
});
