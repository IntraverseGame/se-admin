import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "./button.tsx";
import { ConfirmDialog } from "./confirm-dialog.tsx";

// The control behind "destructive actions name their target and need a
// confirmation" (specs/security/browser-and-data.md).

const setup = (destructive = false) => {
  const onConfirm = vi.fn<() => void>();
  render(
    <ConfirmDialog
      trigger={<Button>Suspend partner</Button>}
      title="Suspend partner?"
      description="Partner acme will no longer be able to open rounds."
      confirmLabel="Suspend acme"
      destructive={destructive}
      onConfirm={onConfirm}
    />,
  );
  return { onConfirm, user: userEvent.setup() };
};

describe("ConfirmDialog", () => {
  it("shows nothing until the trigger is pressed", () => {
    setup();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("names the target, in an accessible alert dialog", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Suspend partner" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Suspend partner?",
    });
    expect(dialog).toHaveAccessibleDescription(
      "Partner acme will no longer be able to open rounds.",
    );
    expect(
      screen.getByRole("button", { name: "Suspend acme" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });

  it("does not act on cancel, and gives focus back to the trigger", async () => {
    const { onConfirm, user } = setup();
    const trigger = screen.getByRole("button", { name: "Suspend partner" });
    await user.click(trigger);
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("does not act on Escape", async () => {
    const { onConfirm, user } = setup();
    await user.click(screen.getByRole("button", { name: "Suspend partner" }));
    await screen.findByRole("alertdialog");
    await user.keyboard("{Escape}");
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("acts once on confirm and closes", async () => {
    const { onConfirm, user } = setup();
    await user.click(screen.getByRole("button", { name: "Suspend partner" }));
    await user.click(
      await screen.findByRole("button", { name: "Suspend acme" }),
    );
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("styles the confirm button as destructive only when asked", async () => {
    const first = setup(true);
    await first.user.click(
      screen.getByRole("button", { name: "Suspend partner" }),
    );
    expect(
      await screen.findByRole("button", { name: "Suspend acme" }),
    ).toHaveClass("bg-destructive");
  });

  it("uses the primary style by default", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Suspend partner" }));
    expect(
      await screen.findByRole("button", { name: "Suspend acme" }),
    ).toHaveClass("bg-primary");
  });
});
