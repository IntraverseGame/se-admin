import { AlertDialog } from "@base-ui/react/alert-dialog";
import type { ReactElement } from "react";

import { Button } from "./button.tsx";

export type ConfirmDialogProps = {
  readonly trigger: ReactElement;
  readonly title: string;
  /** Names the target of the action, so the staff member sees what changes. */
  readonly description: string;
  readonly confirmLabel: string;
  readonly destructive?: boolean;
  readonly onConfirm: () => void;
};

/**
 * Every destructive or irreversible action goes through this dialog and names
 * its target (specs/security.md). Focus returns to the trigger on close.
 */
export const ConfirmDialog = ({
  trigger,
  title,
  description,
  confirmLabel,
  destructive = false,
  onConfirm,
}: ConfirmDialogProps) => (
  <AlertDialog.Root>
    <AlertDialog.Trigger render={trigger} />
    <AlertDialog.Portal>
      <AlertDialog.Backdrop className="fixed inset-0 bg-foreground/30" />
      <AlertDialog.Popup className="fixed left-1/2 top-1/2 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-popover p-5 text-popover-foreground">
        <AlertDialog.Title className="text-base font-medium">
          {title}
        </AlertDialog.Title>
        <AlertDialog.Description className="mt-2 text-sm text-muted-foreground">
          {description}
        </AlertDialog.Description>
        <div className="mt-5 flex justify-end gap-2">
          <AlertDialog.Close render={<Button variant="outline" />}>
            Cancel
          </AlertDialog.Close>
          <AlertDialog.Close
            render={
              <Button variant={destructive ? "destructive" : "primary"} />
            }
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialog.Close>
        </div>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  </AlertDialog.Root>
);
