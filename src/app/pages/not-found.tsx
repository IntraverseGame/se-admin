import { Link } from "@tanstack/react-router";

export const NotFoundPage = () => (
  <div className="flex flex-col items-start gap-2">
    <h1 className="text-xl font-medium">Page not found</h1>
    <p className="text-muted-foreground">There is nothing at this address.</p>
    <Link
      to="/"
      className="underline underline-offset-4"
    >
      Back to home
    </Link>
  </div>
);
