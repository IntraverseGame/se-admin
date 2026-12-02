import { useRouter } from "@tanstack/react-router";
import { useState } from "react";

import { Button } from "@/shared/ui/button.tsx";

/**
 * The route error boundary (specs/admin-app.md, Errors): a retry and a
 * reference to quote to the maintainers, never the error's message or stack.
 * The router passes the error and the component ignores it on purpose: what a
 * failed route said may hold server text or internals.
 */
export const RouteError = () => {
  const router = useRouter();
  const [reference] = useState(() => crypto.randomUUID().slice(0, 8));
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-2"
    >
      <h1 className="text-xl font-medium">Something went wrong</h1>
      <p className="text-muted-foreground">
        This page could not be shown. Try again; if it keeps failing, quote the
        reference below.
      </p>
      <p className="text-muted-foreground">
        Reference: <code>{reference}</code>
      </p>
      <Button
        variant="outline"
        onClick={() => {
          void router.invalidate();
        }}
      >
        Try again
      </Button>
    </div>
  );
};
