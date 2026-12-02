---
name: add-a-dependency
description: Use before adding, upgrading across a major version, or removing a dependency or a development tool. Applies the ADR, the allow-list, the 7-day release age, and the lifecycle-script rules.
---

# add-a-dependency

Every dependency is code that runs with staff access. The policy is in
[ADR-001](../../../decisions/ADR-001-toolchain-and-dependency-allow-list.md) and
[`specs/security/supply-chain-and-workflows.md`](../../../specs/security/supply-chain-and-workflows.md#supply-chain).

## Prerequisites

- A concrete need the standard platform or an existing dependency cannot meet.
- The human knows a new dependency needs an ADR.

## Workflow

1. **Ask first.** Use [ask-the-human](../ask-the-human/SKILL.md) with the
   candidate, what it replaces, and the alternatives, including writing the few
   lines yourself.
2. **Vet the candidate**: maintainers and history, license compatible with MIT,
   download count, open advisories, size and transitive dependencies, whether it
   runs an install script, whether it has provenance, whether it touches the
   network or the DOM in surprising ways. Prefer one with no runtime
   dependencies.
3. **Write the ADR** (or amend ADR-001's allow-list through a new ADR) from the
   [template](../../templates/adr.md), with status `proposed` until a human
   accepts it.
4. **Add it** at an exact version (no `^` or `~`; `savePrefix` is empty):
   `pnpm add --save-exact <name>` at the repository root. pnpm refuses a
   version published less than 7 days ago (`minimumReleaseAge`); wait rather
   than overriding it. Lifecycle scripts stay off: a package that needs one is
   refused unless an ADR adds it to `allowBuilds`.
5. **Update the allow-list** in `tools/allowed-dependencies.json` (the file
   `tools/check-dependency-allowlist.ts` reads), and the list in the ADR.
   Lint reads the same file: a bare import that is not on the allow-list **and**
   declared in `package.json` fails `pnpm lint` (`se-admin/import-boundaries`).
   Say where the package may be used: the domain, application and infrastructure
   layers import none, `shared/ui` only the UI libraries (`packagesForPlace` in
   `tools/lint/packages.ts`), `presentation`, the app and `main.tsx` any runtime
   package. A package on the deny-list in `tools/lint/packages.ts` (HTTP
   wrappers, date and utility libraries, HTML-from-text renderers, string
   evaluators, duplicate UI kits, CSS-in-JS, script loaders, crypto and Node
   polyfills) is refused with its reason even when listed; removing it from the
   deny-list is part of the ADR.
6. **Verify**: `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm audit`; read
   the lockfile diff for unexpected packages.
7. Update the security spec's supply-chain section if the policy changed.

## Constraints

- No `replace`-style overrides, git or tarball URL dependencies, or `latest`.
- Never bypass the release age, the trust policy, or the allow-list check to get
  a version in; a documented, scoped exception needs an ADR.
- A new GitHub Action is a dependency too: pin it by full commit SHA and read
  what it does ([`specs/security/supply-chain-and-workflows.md`](../../../specs/security/supply-chain-and-workflows.md#supply-chain)).

## Useful commands

```sh
pnpm add --save-exact <name>
pnpm why <name>
pnpm audit
pnpm check:deps
```

## Expected output

The ADR, the pinned dependency, the updated allow-list and its test.

## References

- [ADR-001](../../../decisions/ADR-001-toolchain-and-dependency-allow-list.md),
  [reviewer agent](../../agents/reviewer.md)
