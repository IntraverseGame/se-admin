# ADR-004 — Public repository hardening and content policy

- Status: accepted
- Date: 2026-12-02

## Context

A staff panel for a real-money platform is public code. A leaked secret, an
internal hostname, or a real person's data in the history cannot be recalled. A
compromised workflow or dependency is the other major risk. We need defence in
depth that does not depend on any one person's care.

## Decision

Layers, each a backstop for the previous one:

1. **Rules for agents and people** ([AGENTS.md](../AGENTS.md#public-repository),
   the `public-repo-hygiene` skill) naming what never goes in.
2. **Git hooks** (`pnpm hooks`): `.githooks/pre-commit` scans staged content
   with the repository's scanner; `.githooks/commit-msg` refuses AI attribution.
3. **`pnpm check:public`**: `tools/check-public-content.ts`, rules in
   `tools/public-content-rules.ts`, an allowlist in
   `tools/public-content-allowlist.json` whose entries need a reason. It runs in
   `pnpm check` and in the CI `public-content` job. The scanner is repository
   code with tests.
4. **GitHub features:** secret scanning with push protection (including
   non-provider patterns), private vulnerability reporting, Dependabot alerts,
   code scanning (CodeQL), `dependency-review` on pull requests, and OpenSSF
   Scorecard.
5. **Workflow hardening**, enforced by `tools/check-workflows.ts` in the
   `workflows-lint` job: actions pinned by full commit SHA, top-level
   `permissions: {}`, `persist-credentials: false`, no `pull_request_target`, no
   secrets for forks.
6. **Repository rules** on `main` (see the settings runbook): required review by
   a code owner, resolved threads, the `ci-ok` check, signed commits, linear
   history, no force-push.
7. **A response plan** for a leak: rotate first, then purge
   ([incident response](../runbook/security/incident-response.md)).

We do **not** adopt the gitleaks action: its organization licence and a prebuilt
binary we cannot audit conflict with the supply-chain stance. Our own scanner is
small, tested, and tuned to this repository's private-data concerns (internal
hostnames, private repository links, local paths), which generic scanners do not
cover. GitHub's native scanning covers provider tokens.

## Alternatives considered

- **gitleaks or trufflehog in CI.** Rejected as above; may be reconsidered with
  an ADR.
- **Review only.** Rejected: humans miss things in large diffs.

## Consequences / tradeoffs

- We maintain the scanner's rules and its false-positive allowlist.
- A hook can be bypassed locally (`--no-verify`); the CI job and GitHub push
  protection are the real gates, and the rules forbid bypassing.

## References

- [`specs/security/public-content.md`](../specs/security/public-content.md),
  [`runbook/security/`](../runbook/security/github-repository-settings.md)

## Amendment 2026-12-02

A first review of the tooling found ways past it; the layers are hardened as
follows (details in
[`specs/security/public-content.md`](../specs/security/public-content.md) and
[`specs/security/supply-chain-and-workflows.md`](../specs/security/supply-chain-and-workflows.md)):

- **Never-allowed rules.** Credential-shaped content rules and the secret path
  rules cannot be excused by an inline marker or an allowlist entry; the
  allowlist validator rejects such an entry.
- **No hiding places.** Very long lines are scanned in windows; a file with a
  NUL byte is never skipped (UTF-16 is decoded, binaries are scanned for
  credential shapes, and a NUL in a text file is a finding).
- **Wider rules** for AI-provider keys, provider-prefixed tokens, cloud account
  and zone ids, camelCase and unquoted secret assignments, `*.pages.dev` and
  `*.workers.dev`, the organization's own domain, internal hostnames in URL
  contexts, private-repository links in every form and letter case, and wider AI
  attribution; path rules for `.dev.vars`, `.wrangler/`, `*.tfstate`, `*.p8`,
  and `*.env`.
- **The `commit-msg` hook also checks `#` lines**, and a new CI job,
  `commit-messages` (`tools/check-commit-messages.ts`), checks every commit
  message, the pull request title, and the body on the server, closing the
  `--no-verify` route.
- **The workflow lint is closed by default** (flow-style refused, exact
  `permissions: {}`, write only for `security-events` and `id-token`, no
  `secrets.*` other than `GITHUB_TOKEN`, no `${{ }}` inside a script, no writes
  to `GITHUB_ENV` or `GITHUB_PATH`).
- **A stated limit:** in `--staged` mode the scanner and allowlist are read from
  the working tree, so changes to `tools/` are guarded by CODEOWNERS review and
  CI, not by the hook.
