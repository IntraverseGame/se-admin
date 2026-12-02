---
name: vite
description: Use when changing the Vite 8 build, dev server, or environment handling of the admin app. Env policy (the bundle is public), the headers file, no source maps, the preview server, and no new plugin without an ADR.
---

# vite

## Prerequisites

- [`specs/security.md`](../../../specs/security.md) (headers, public bundle) and
  [`runbook/release/hosting.md`](../../../runbook/release/hosting.md).

## Workflow

1. **Config lives in `vite.config.ts`** (and `vitest.config.ts` for the two test
   projects). Vite 8, the React plugin, the
   Tailwind plugin, an `@` alias to `src`, build target `es2023`.
2. **Environment policy.** The bundle is public: anything Vite inlines is
   world-readable. So `envDir` is `false` (no `.env` files are read), no
   `VITE_*` variable may hold a secret, a token, or an internal URL, and nothing
   reads `import.meta.env` for configuration of that kind. Runtime configuration
   that is not secret is added through a reviewed spec change. The backend is
   reached same-origin, so no base URL is needed.
3. **Headers.** `headers.ts` is the single source of the security headers. The
   build emits `dist/_headers` from it. The **dev server sends no security
   headers** (the React refresh preamble is inline, which the CSP forbids); the
   **preview server** (`pnpm preview`) sends the security headers, but not the
   cache headers, so the CSP is exercised on the built bundle before release. A
   change goes through `pnpm check:headers` (it builds first, then inspects
   `dist/`), the security spec, and an ADR if it loosens anything.
4. **No source maps** in the release build (`build.sourcemap: false`); a debug
   build for local use is fine and is never published.
5. **No inline script or style.** The theme is applied by the external
   `public/theme-init.js`; Vite is configured not to inline assets that would
   need `data:` scripts, and the HTML has no inline `<script>`.
6. **Never add a plugin** (Vite or Rollup) without an ADR: a plugin runs with
   build-time code execution. The same holds for upgrading across a major
   version ([add-a-dependency](../add-a-dependency/SKILL.md)).
7. **Run it:**
   - `pnpm dev`: dev server with HMR on localhost;
   - `pnpm build`: the production bundle in `dist` (with `_headers`);
   - `pnpm preview`: serves the built bundle with the real security headers.
8. Keep `vite.config.ts` free of absolute paths, hostnames, and secrets.

## Constraints

- Public bundle: nothing in it is private (the content scanner also runs on the
  built output in the release process where specified).
- No remote font, script, or style in `index.html`.
- Do not weaken `build.target`, minification, or the headers to make something
  work; fix the cause.

## Useful commands

```sh
pnpm dev
pnpm build
pnpm check:headers
```

## Expected output

A build that emits only intended files, with `_headers`, no source maps, and no
environment-derived values.

## References

- Vite docs: <https://vite.dev/config/>, <https://vite.dev/guide/env-and-mode>,
  <https://vite.dev/guide/build>.
- [tailwind](../tailwind/SKILL.md), [ADR-001](../../../decisions/ADR-001-toolchain-and-dependency-allow-list.md)
