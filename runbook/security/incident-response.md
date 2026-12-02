# Incident response

## When to use

A secret or private data may have reached this repository, a vulnerability
report arrives, or a dependency, action, or maintainer account may be
compromised.

## Prerequisites

- Admin rights, and access to whatever the secret protects.
- Do not discuss details in public issues, pull requests, or chat that is
  public.

## Steps

### A leaked secret or private data

1. **Rotate or revoke first.** Assume it is already copied: anything public for
   even a minute is compromised. Rotate the credential at its owner, and check
   its logs for use.
2. **Stop the spread.** Do not quote the value anywhere (including this thread).
3. **Remove it from the tree** with a normal pull request.
4. **Purge history** only after rotation: rewrite history on the affected
   branches (for example with `git filter-repo`), force-push by an admin through
   a temporary ruleset change, and tell all contributors to re-clone. Close and
   re-open or delete pull requests whose refs still hold the content.
5. **Ask GitHub support** to remove cached views and the commits from forks and
   `refs/pull/*`, giving the repository, the commit hashes, and that a secret
   was exposed (not the secret). Sensitive data on GitHub can stay reachable by
   hash until it is purged.
6. **Review** how it got through: the pre-commit hook, `pnpm check:public`, and
   push protection. Add a scanner rule or a test if a pattern was missed.
7. **Record** a short, non-sensitive post-mortem in a private place.

### A vulnerability report

1. Acknowledge within **3 business days**; assess within **10** and set a
   severity.
2. Work in a **private security advisory** (and a private fork) so the fix stays
   non-public until release.
3. Fix, review ([reviewer](../../.ai/agents/reviewer.md) gate), release, then
   publish the advisory, requesting a CVE if warranted, and credit the reporter
   if they wish.
4. Add a regression test and, if it was a class of problem, a rule.

### A compromised dependency, action, or account

1. Pause merges. Revoke the maintainer's sessions and tokens; rotate repository
   and organization secrets (there should be none for deployment).
2. Identify the affected versions and commits; revert or pin to a known-good
   version; keep `minimumReleaseAge` in force.
3. Re-run the [security audit](../../.ai/skills/security-audit/SKILL.md) on the
   affected area.

## Verification

The credential no longer works; `git log --all -S<pattern>` finds nothing after
the purge (do not paste the value, use a hash or a partial marker you control);
GitHub support confirms removal.

## Troubleshooting

| Symptom                        | Cause and fix                                                                 |
| ------------------------------ | ----------------------------------------------------------------------------- |
| the value is still in a fork   | Ask GitHub support; forks hold their own copy.                                |
| push protection blocked a push | Remove the value. If it is a false positive, use the bypass flow and say why. |

## Escalation

The repository owner and the engineering manager, reached through the
organization's private channels; for personal data, the data-protection contact
of your organization. Names and contact details are kept privately by the
operators, never in this repository.

## References

- [`SECURITY.md`](../../SECURITY.md),
  [`specs/security.md`](../../specs/security.md),
  [github-repository-settings](./github-repository-settings.md)
