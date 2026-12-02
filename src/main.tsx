import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { Providers } from "@/app/providers.tsx";
import { createAppRouter } from "@/app/router.tsx";
import { createApp } from "@/app/wire.ts";

// Geist and Geist Mono, self-hosted: variable weight, upright and italic. No
// remote font (the CSP font-src is 'self'; specs/design-system/tokens.md).
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/geist/wght-italic.css";
import "@fontsource-variable/geist-mono/index.css";
import "@fontsource-variable/geist-mono/wght-italic.css";
import "@/styles/index.css";

const app = createApp();
app.preferences.theme.applyStored();

const container = document.querySelector("#root");
if (container === null) {
  throw new Error("The page has no #root element.");
}

createRoot(container).render(
  <StrictMode>
    <Providers app={app}>
      <RouterProvider router={createAppRouter()} />
    </Providers>
  </StrictMode>,
);
