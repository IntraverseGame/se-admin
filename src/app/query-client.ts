import { QueryClient } from "@tanstack/react-query";

/**
 * An error that carries an HTTP-like status, which a retry cannot fix when it
 * is a 4xx.
 */
const statusOf = (error: unknown): number | undefined => {
  if (typeof error === "object" && error !== null && "status" in error) {
    const { status } = error as { status: unknown };
    return typeof status === "number" ? status : undefined;
  }
  return undefined;
};

/**
 * Server data lives in this cache only (specs/admin-app.md). Defaults: a short
 * stale time, no refetch on every focus, and no retry of a 4xx (the request is
 * wrong, or the staff member is not allowed). Mutations never retry on their
 * own: a write is repeated only with its idempotency key.
 */
export const createQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          const status = statusOf(error);
          if (status !== undefined && status >= 400 && status < 500) {
            return false;
          }
          return failureCount < 2;
        },
      },
      mutations: { retry: false },
    },
  });
