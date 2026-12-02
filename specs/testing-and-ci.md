# Testing and CI

## Purpose

The test levels, the repository checks, and the CI jobs that gate a change.

## Scope

**Implemented (foundation):** the tools tests (scanner and its hardening cases,
allow-list, workflow lint, hooks, the commit-message rule, design rules, build
output, the lint-rule suites in `tools/lint/`), the header and `index.html`
tests, tests of the app foundation (the shell, the router with its error,
pending and focus behavior, the query client, formatting), the `shared/ui`
component tests, the `preferences` module's tests in every layer, and the CI
workflows. **Planned:** tests for feature modules as they are built, an
end-to-end suite (Playwright), and an automated accessibility pass.

## Contract

### Test levels

Vitest runs two projects (`vitest.config.ts`): `app` (jsdom) and `tools` (node).

| Level          | Tool                                                        | Where                                    | Status      |
| -------------- | ----------------------------------------------------------- | ---------------------------------------- | ----------- |
| domain         | Vitest, pure                                                | `src/modules/*/domain/*.test.ts`         | implemented |
| application    | Vitest, against fakes of the ports                          | `src/modules/*/application/*.test.ts`    | implemented |
| infrastructure | Vitest, against fakes of the browser objects                | `src/modules/*/infrastructure/*.test.ts` | implemented |
| presentation   | Vitest, jsdom, Testing Library                              | `src/modules/*/presentation/*.test.tsx`  | implemented |
| app and pages  | Testing Library through the router                          | `src/app/*.test.tsx`                     | implemented |
| tools          | Vitest (node)                                               | `tools/*.test.ts`                        | implemented |
| shared/ui      | Vitest, jsdom, Testing Library, by role and name            | `src/shared/ui/*.test.tsx`               | implemented |
| lint rules     | oxlint run on fixture files with the repository's config    | `tools/lint/*.test.ts`                   | implemented |
| headers        | `headers.test.ts`; the built bundle by `pnpm check:headers` | repository root, `tools/`                | implemented |
| e2e            | Playwright                                                  | `e2e/`                                   | planned     |
| a11y pass      | automated rules in the e2e suite                            | `e2e/`                                   | planned     |

The lint-rule suites run the repository's own oxlint and `.oxlintrc.json` over
fixture files at real paths, and assert that a rule fires on every refused case
and stays silent on every allowed one, so a rule cannot go vacuous:

- `tools/lint/import-boundaries.test.ts`: for each layer, `wire.ts`, the app,
  `shared/kernel`, `shared/ui`, `main.tsx`, tests and tooling, imports that must
  be refused (including relative cross-module imports, traversal, test files,
  unlisted, denied and remote packages, `require`, `import.meta.glob`, computed
  `import()`, nested layer folders) and imports that must pass (ADR-011).
- `tools/lint/browser-rules.test.ts`: markup sinks, storage and transports in
  bare and member form, navigation, embedding elements, remote URLs, and the
  native guardrails (`specs/security/browser-and-data.md`).
- `tools/lint/browser-escapes.test.ts`: the same through TypeScript wrappers
  (casts, `!`, parentheses, sequence expressions), through a name bound to a
  global object, through object keys, `setAttribute`, `execCommand` and JSX
  spreads, and `public/` as browser code with its one exemption.
- `tools/lint/boundaries-escapes.test.ts`: package subpaths that walk out of the
  package, Vite's `?raw`-style suffixes, `new URL(…, import.meta.url)`,
  `import.meta` aliases, `*.spec.*` names, `public/` imports, and that the
  plugin gives the same diagnostics whatever directory oxlint starts in and
  refuses a file outside the repository.
- `tools/lint/boundaries.test.ts`: the classification and package policy as
  plain unit tests.
- `tools/source-hygiene.test.ts`: comments that switch a check off (every
  spacing, case and invisible-character form), the allow-list, triple-slash
  references, symbolic links; and that this repository passes.
  `tools/source-hygiene-other.test.ts`: the other tools' exclusion comments and
  global declarations. `tools/source-hygiene-files.test.ts`: ignore files,
  second linter configurations, files git ignores (in a throwaway repository,
  tracked and untracked), excluded folders, and the lint configuration's
  exclusions. `tools/source-hygiene-attributes.test.ts`: a nested or oddly
  capitalised `.gitattributes`, every added attribute line in the root file
  (`-diff`, `binary`, `linguist-generated`, `-text`, `filter=`, `merge=`,
  whitespace and CR variants), a missing or repeated pin, that CODEOWNERS names
  the file, in a throwaway repository, and that this repository passes.
  `tools/source-characters*.test.ts`: every invisible, bidirectional and
  lookalike character class (an override in a comment, a zero-width character in
  an identifier, a Cyrillic letter in an import path, a no-break space, tag
  characters, a variation selector, a byte-order mark in the middle and at the
  start), the typographic set of Markdown, file names, UTF-16 and other
  non-UTF-8 files, a carriage return (bare, in CRLF, rewinding a comment), file
  names that collide in case or Unicode form or that Windows cannot write (in a
  throwaway repository, using index entries, since a case-insensitive disk
  cannot hold both), and a text file named like a binary format
  (`tools/source-characters-lines-names.test.ts`, with a real PNG header, a
  font, a module and a gzip header passing), the allow-list, and that this
  repository passes (the characters are built from code points, so the test file
  is ASCII). `tools/lint-rule-names.test.ts`: every spelling oxlint reads as one
  rule, a second spelling in either order (also in an override), and the pinned
  oxlint proving that such an entry silences a rule.
- `tools/lint-roots.test.ts`: every script and source file is under a lint root.
- `tools/build-output.test.ts`: the output's file types, SVGs, headers file and
  HTML. `tools/bundle-rules.test.ts`: the built text's URLs, escapes and sinks.

Changing a rule changes a fixture in the same pull request. `shared/ui`
components are tested like presentation: Testing Library by role and name, the
keyboard, focus, and (for the confirm dialog) that cancel and Escape never act.

### Rules

- Deterministic and hermetic: no real network, clock, or secrets. Inject time;
  use a fake of the port, or of the browser object an adapter takes.
- Query by role and accessible name; assert typed error codes, not messages.
- Money as strings or `bigint`.
- Fixtures are synthetic
  ([public-repo-hygiene](../.ai/skills/public-repo-hygiene/SKILL.md)).
- Each tooling rule has a fixture that must fail and one that must pass; the
  scanner also has cases for every way it was once evaded (NUL bytes, UTF-16
  with and without a byte order mark, very long lines, camelCase names, a marker
  on a credential rule, invisible characters, base64, a header split across a
  line break), the workflow linter has one for every shape it refuses, the
  lockfile check is mutated (an alias in an importer, an alias in a snapshot,
  the `npm:` form, a flow collection, text in a peer suffix), the script
  allow-list has a refused case for every kind of command it exists to stop and
  the pins are mutated (a flag edited in each kind of gate script, a gate
  dropped from a chain, a new script; `tools/manifest-policy.test.ts`: a wireit
  `env` or `service`, a top-level key that steers the toolchain, a pinned value
  changed), the lint configuration is mutated (every security rule off or warn,
  a second spelling of a rule, options on a plugin rule, options on any other
  security rule (`tools/lint-config-options.test.ts`, each shown to make the
  pinned oxlint report less), `denyWarnings`, `jsPlugins`, a category, a subtree
  override), and a lookalike letter of another script, an accented letter, a
  combining mark and a tool spelled with digits
  (`tools/confusables-leet.test.ts`, with ordinary prose and numbers that must
  not match) are tried against the commit-message rule, the identity rule and
  the scanner, and the commit-message check is run against real git history with
  control characters in the messages, a tool as the author or committer, and a
  first push. Fake credentials are built from pieces at run time, never written
  whole.
- Never weaken or skip a test, a lint rule, a scanner rule, or a header to go
  green.
- Both themes are exercised where colour or contrast matters.

### Repository checks (`pnpm check`)

`format:check`, `lint` (oxlint, stylelint), `typecheck` (app and tools), `test`
(both projects), `check:deps` (allow-list), `check:public` (content scan),
`check:workflows` (workflow rules), `check:design`, and `check:headers`, which
**builds the bundle first** and then inspects it, so `pnpm check` includes a
build. Scripts are wireit tasks with declared inputs; CI runs with no task
cache.

### CI jobs (`.github/workflows/ci.yml`)

`lint`, `format`, `typecheck`, `unit`, `allow-list`, `public-content`,
`workflows-lint`, `design`, `build` (which also runs `check:headers`),
**`commit-messages`** (every commit message of a pull request or push, and the
title and body of a pull request, against the AI-attribution rule, through
environment variables; it re-runs when a title or body is edited), and the
aggregate **`ci-ok`**, the one required status check. Other workflows:
`codeql.yml` (code scanning), `dependency-review.yml` (pull requests),
`scorecard.yml` (supply-chain posture), `audit.yml` (weekly `pnpm audit`).

### Workflow rules

Summarized here; the full list is in
[supply chain and workflows](./security/supply-chain-and-workflows.md#github-actions-rules).
Top-level `permissions: {}`; actions pinned by full commit SHA and owned by an
allowed owner; only the registered events for each file (`push` on `main` only,
whatever the spelling of `on:`); one of the three listed runner labels; a write
permission only where it is listed for that file with its reason; no `secrets.*`
other than `GITHUB_TOKEN`; no `${{ }}` inside a script; installs use
`--frozen-lockfile --ignore-scripts`, and no other installer; no unpinned
container image. The linter refuses shapes it cannot read, including a key whose
value is on the next line. `tools/check-workflows.ts` enforces them.

## Errors and edge cases

A flaky test is a bug to fix, not to retry. A tooling test that reads a file
outside its folder lists it in its wireit `files`, or a cached pass could hide a
failure.

## Security

CI holds no deploy credential and uses no secret. See
[security](./security/supply-chain-and-workflows.md#supply-chain).

## References

- [Security](./security.md),
  [ADR-001](../decisions/ADR-001-toolchain-and-dependency-allow-list.md),
  [ADR-004](../decisions/ADR-004-public-repo-hardening-and-content-policy.md),
  [`.ai/memories/testing.md`](../.ai/memories/testing.md)
