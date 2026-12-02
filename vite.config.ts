import { resolve } from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { type Plugin, defineConfig } from "vite";

import { renderHeadersFile, securityHeaders } from "./headers.ts";

// Writes `dist/_headers` from headers.ts, the one source of the policy.
const securityHeadersFile = (): Plugin => ({
  name: "se-admin:security-headers-file",
  apply: "build",
  generateBundle() {
    this.emitFile({
      type: "asset",
      fileName: "_headers",
      source: renderHeadersFile(),
    });
  },
});

// The preview server sends the real policy, so what is previewed is what ships.
const previewHeaders = (): Plugin => ({
  name: "se-admin:preview-headers",
  configurePreviewServer(server) {
    server.middlewares.use((_request, response, next) => {
      for (const [name, value] of Object.entries(securityHeaders)) {
        response.setHeader(name, value);
      }
      next();
    });
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), securityHeadersFile(), previewHeaders()],
  resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
  // No env files: the bundle is public, so nothing in it may come from a
  // secret, and nothing is configured by an environment variable. The API is
  // same-origin (specs/security.md).
  envDir: false,
  // No source maps in a release (specs/security.md).
  build: { target: "es2023", sourcemap: false, assetsInlineLimit: 0 },
  server: { host: "127.0.0.1", strictPort: true },
  preview: { host: "127.0.0.1", strictPort: true },
});
