---
name: public-repo-hygiene
description: Use before writing or committing any file, fixture, screenshot, log, issue text, or comment in this public repository. Lists what never goes in, how to write synthetic fixtures, and how to run the content scanner.
---

# public-repo-hygiene

This repository is public: what is committed, posted, or pasted into an issue
cannot be taken back once cloned or cached. The policy is in
[ADR-004](../../../decisions/ADR-004-public-repo-hardening-and-content-policy.md).

## Never add, in any file, commit, issue, pull request, log, or agent output

- Credentials: passwords, API keys, tokens, session cookies, private keys,
  certificates, connection strings, `.env` files (only `.env.example` with no
  values), cloud or deploy credentials.
- Internal hostnames, URLs, IP addresses, dashboards, cloud account or resource
  identifiers, tunnel or VPN details.
- Unpublished backend internals. The backend's admin API enters only as a
  reviewed copy ([`specs/admin-api-contract.md`](../../../specs/admin-api-contract.md)).
- Personal data: real names, emails, handles, phone numbers of staff, players,
  or partners, unless already public as a maintainer. Real player or partner
  data in a fixture, screenshot, HAR file, or log.
- Absolute local paths (`/Users/<name>/`, `C:\Users\<name>\`) and machine names.
- Links to private repositories or private documents.
- Unreleased security findings (use [SECURITY.md](../../../SECURITY.md)).
- Attribution to an AI model or agent: no co-author trailer, no "Generated
  with" line, no agent footer.

When unsure, leave it out and ask the human.

## Synthetic fixtures

- Domains: `example.com`, `example.org`, `*.test`, `*.invalid`. Never a real
  domain of the organization or a partner.
- IP addresses: documentation ranges `192.0.2.0/24`, `198.51.100.0/24`,
  `203.0.113.0/24`, and `2001:db8::/32`.
- Names and emails: invented, plainly fake (`Ada Example`, `staff-1@example.com`).
  Never a real person's, never a pattern that could be real.
- Keys and tokens: obviously fake, shaped to fail real validators and the
  scanner's high-confidence patterns, for example the word `FAKE` or a run of
  `0`, never a value that was ever real or looks like a real provider token.
- Money and ids: round, invented numbers and ids that match no real record.

## Run the scanner

```sh
pnpm check:public        # scans the tracked and untracked, non-ignored files
```

The pre-commit hook scans what is staged (from the index), `pnpm check` and CI
scan everything, and the CI `commit-messages` job checks commit messages, the
pull request title, and its body. A hit is fixed by removing the content. A real
secret that was ever committed or pushed is treated as leaked: rotate it first,
then follow [incident response](../../../runbook/security/incident-response.md).

**What can and cannot be excused.** Credential rules (private keys, provider
tokens, JWTs, AI-provider keys, `.npmrc` tokens, and the heuristic ones: secret
assignments, bearer, Basic, cookie, URL and connection-string credentials, the
bare `0x` 32-byte value, the recovery phrase) and secret paths (`.env`, key files, `.dev.vars`, `*.tfstate`) can **never** be
excused: neither an inline `public-content: allow <rule> -- <reason>` marker nor
an allowlist entry works, and the validator rejects such an entry; fix the
content, or the rule in review. A false positive of an excusable rule (a
hostname, an email, a repository link, an AI-attribution phrase) takes the
marker on its line, or an entry in
`tools/public-content-allowlist.json` with an exact path and a reason, reviewed
like code. Never loosen a rule to make a real hit pass, and never build a
credential-shaped string into a fixture: assemble a fake from pieces at run time,
as the scanner's own tests do.

**Hiding is a finding.** A file with a NUL byte is not skipped (UTF-16 is decoded,
with or without a byte order mark; binaries are scanned for credential shapes;
and a NUL in a file of no known binary type is itself a finding), and very long lines are scanned in full.

## Constraints

- Do not paste an environment variable's value, a cookie, or a token into chat,
  an issue, a commit message, or a test. Treat chat output as possibly public.
- Do not read `.env*`, `.dev.vars*`, `.npmrc`, `.netrc`, `*.pem`, `*.key`,
  `*.p8`, `*.tfstate*`, or `.aws` contents; the agent settings deny it. `.audit/`
  holds your own audit findings: read them, never commit or paste them.
- Screenshots and recordings are reviewed for real data and internal URLs before
  they are added.

## Expected output

Files that pass `pnpm check:public` and hold only synthetic data.

## References

- [`specs/security/public-content.md`](../../../specs/security/public-content.md),
  [runbook/security/content-review.md](../../../runbook/security/content-review.md)
