# ADR-007 — Cloudflare security-audit skill, pinned and not vendored

- Status: accepted
- Date: 2026-12-02

## Context

Cloudflare publishes an open-source (MIT) security-audit skill for coding
agents: <https://github.com/cloudflare/security-audit-skill>. It runs a phased
audit (reconnaissance, hunting, validation, reporting). It ships about 320 KB,
including executable `.cjs` validators. A hardened public repository should not
run, or carry, code that nobody reviewed at the commit in use.

## Decision

- Use the skill, **pinned to commit `c1c8a8c1471069fb0e188eeaff69b8e8db6564a8`**
  (2026-09-14).
- **Do not vendor it.** The `security-audit` skill in `.ai/skills` is a thin
  wrapper: it fetches the pinned commit with `git clone` and `git checkout` into
  a directory outside the repository, verifies `HEAD` equals the pin, and the
  agent reads `SKILL.md` and every `.cjs` before running anything. It never runs
  an `npx` installer.
- Reports go to the gitignored `.audit/` directory. **Findings about unreleased
  vulnerabilities are never committed** or put in an issue, a pull request, or a
  comment; they go to a private advisory.
- The audit covers only this repository's code.
- **Bumping the pin** needs a note on this ADR (or a successor) recording that
  the diff between the old and new commits was reviewed.

## Alternatives considered

- **Vendor the files.** Rejected: executable code and a large prompt surface in
  the tree, to be re-reviewed on every sync.
- **Install with `npx skills add`.** Rejected: floating version, unreviewed
  install step.
- **No external audit skill.** Rejected: an independent method finds what our
  own rules do not.

## Consequences / tradeoffs

- Running the audit needs network access and a manual fetch.
- The pin ages; the bump procedure keeps it deliberate.

## References

- [`.ai/skills/security-audit`](../.ai/skills/security-audit/SKILL.md),
  [security-auditor agent](../.ai/agents/security-auditor.md),
  [ADR-004](./ADR-004-public-repo-hardening-and-content-policy.md)
