import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { PreferencesProvider } from "@/modules/preferences/presentation/preferences-context.tsx";
import { TooltipProvider } from "@/shared/ui/tooltip.tsx";

import type { App } from "./wire.ts";

export type ProvidersProps = {
  readonly app: App;
  readonly children: ReactNode;
};

/** Provides every module of the app to its presentation layer. */
export const Providers = ({ app, children }: ProvidersProps) => (
  <QueryClientProvider client={app.queryClient}>
    <PreferencesProvider module={app.preferences}>
      <TooltipProvider>{children}</TooltipProvider>
    </PreferencesProvider>
  </QueryClientProvider>
);
