# Content review before and after publication

## When to use

Before the repository is made public for the first time, before each release,
and whenever material is imported from a private source (a design export, a
copied contract, a screenshot).

## Prerequisites

- A clean checkout at the commit to publish.
- The [public-repo-hygiene](../../.ai/skills/public-repo-hygiene/SKILL.md)
  rules.

## Steps

### First-publication checklist

1. Run `pnpm check` (includes `pnpm check:public`, and a build). Remember what
   the scanner cannot do: it matches patterns, so a secret in a new shape
   passes; in `--staged` mode it and its allowlist are read from the working
   tree, so review any change to `tools/` and to
   `tools/public-content-allowlist.json` by hand
   ([public content](../../specs/security/public-content.md#honest-limits)).
2. Run the content scan over **history**, not only the tree: every commit, every
   branch and tag. If your scanner run covers only the working tree, scan with a
   history-aware tool locally and review hits by hand. If anything real turns
   up, stop and follow [incident response](./incident-response.md); consider
   starting the public history fresh from a reviewed snapshot.
3. Search for what scanners miss: internal hostnames and URLs, account or
   resource identifiers, private repository links, absolute local paths, real
   names and emails, real staff, player, or partner data in fixtures,
   screenshots, recordings, or HAR files, and comments that describe private
   infrastructure.
4. Confirm nothing from the backend beyond its published admin contract (and
   that only as a reviewed copy with its lock entry) is present.
5. Confirm [GitHub settings](./github-repository-settings.md) are applied:
   secret scanning with push protection, private vulnerability reporting, the
   `main` ruleset, restricted and pinned Actions, 2FA.
6. Run the [security audit](../../.ai/skills/security-audit/SKILL.md) (the
   security-auditor agent) and resolve confirmed findings privately.
7. Confirm `SECURITY.md`, `CODE_OF_CONDUCT.md` (conduct reports go through
   private reporting), `SUPPORT.md`, `LICENSE`, and the issue and PR templates
   are in place.
8. Confirm no AI attribution in history or files (the `commit-messages` CI job
   checks pull requests going forward; scan the existing history by hand), and
   that the repository description, topics, and links reveal nothing private.

### Importing material from a private source

Review every file against the never-public list before it is added; add it only
in a pull request that shows the content; prefer re-creating over copying.

### Each release

Repeat steps 1, 3, 4, and 6 for the changes since the last release, and check
the built output for source maps, internal URLs, and environment-derived values.

## Verification

A second person repeats steps 1 to 4 and finds nothing.

## Troubleshooting

| Symptom                     | Cause and fix                                                     |
| --------------------------- | ----------------------------------------------------------------- |
| a scanner false positive    | Allowlist it with a reason, reviewed like code.                   |
| history holds a real secret | Rotate, then purge ([incident response](./incident-response.md)). |

## Escalation

A maintainer and the organization owners.

## References

- [`specs/security/public-content.md`](../../specs/security/public-content.md),
  [ADR-004](../../decisions/ADR-004-public-repo-hardening-and-content-policy.md)
