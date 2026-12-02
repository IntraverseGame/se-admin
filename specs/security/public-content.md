# Public content

Part of the [security spec](../security.md).

## Purpose

This repository is public, and what is committed cannot be taken back. This
chunk lists what never enters it, the layers that enforce that, and the exact
behavior and limits of the tooling.

## Scope

**Implemented:** the scanner (`tools/check-public-content.ts`, rules in
`tools/public-content-rules.ts` and `tools/public-content-extra-rules.ts`, logic
in `tools/public-content.ts` and `tools/public-content-hidden.ts`), the
`pre-commit` and `commit-msg` hooks, the `commit-messages` CI job
(`tools/check-commit-messages.ts`), and the CI `public-content` job. GitHub
secret scanning and push protection are repository settings
([settings runbook](../../runbook/security/github-repository-settings.md)).

## Contract

### What never enters the repository

Credentials or tokens, internal hostnames, IPs, dashboards, or cloud
identifiers, unpublished backend internals, personal data or real staff, player,
or partner data, absolute local paths, links to private repositories, AI
attribution, and unreleased security findings.

### Layers (each a backstop for the one before)

1. Agent and contributor rules ([AGENTS.md](../../AGENTS.md#public-repository),
   [public-repo-hygiene](../../.ai/skills/public-repo-hygiene/SKILL.md)).
2. The **`pre-commit` hook**, which scans staged content (read from the index),
   and **`commit-msg`**, which refuses AI attribution in the whole message,
   comment lines included, except the diff below git's scissors line.
3. **`pnpm check:public`** in `pnpm check` and in CI (`public-content`).
4. The CI job **`commit-messages`**: every commit message of a pull request (or
   push to `main`), its title, and its body, held to the hook's rule on the
   server, because a hook can be skipped with `--no-verify`. Each commit is read
   on its own, by id, so a control character in one message cannot hide text
   (see [supply chain and workflows](./supply-chain-and-workflows.md)). The text
   reaches the script as environment variables.
5. **GitHub secret scanning and push protection**, and private vulnerability
   reporting.

### The scanner

- **Content rules** include credential shapes (private-key blocks, AWS, GitHub,
  npm, Slack, Discord and Telegram, Google, Stripe, AI-provider keys,
  provider-prefixed tokens, JWTs, bearer and Basic authorization values, cookie
  values, URL credentials, passwords in connection strings
  (`Server=...; Password=...;`), `.npmrc` auth tokens, private keys as hex and
  any bare `0x`-prefixed 32-byte value that the line does not call a hash, and
  recovery phrases: twelve or more short lowercase words after "mnemonic", "seed
  phrase", "recovery phrase", and the like), secret assignments (quoted,
  unquoted, with a trailing comment, camelCase, environment style), cloud
  account and zone ids and ARNs, cloud and deployment hostnames (`*.pages.dev`,
  `*.workers.dev`), the organization's own domain, internal hostnames in a URL,
  after a `host:`-style key, or with a port, private IPs and **public IPv4
  addresses** (loopback, private, link-local, carrier-grade NAT, the
  documentation ranges `192.0.2.x`, `198.51.100.x`, and `203.0.113.x`, and
  multicast and reserved addresses are not public; a version number such as
  `v1.2.3.4` is not an address), links to private repositories of the
  organization (through `github.com`, `api.github.com`,
  `raw.githubusercontent.com`, or `ghcr.io`, in any letter case), email
  addresses (other than documentation and noreply domains), personal local paths
  (home directories, `/private/var`, `/var/folders`, `/root`), and AI
  attribution **anywhere in a line**: a "Generated with", "Written by", "Made
  with", "Assisted by", or "Generated using" phrase (also "reviewed by",
  "powered by", "with the help of"), or a co-author or other trailer
  (`Reviewed-by:`, `Signed-off-by:`), naming a model or agent, in a code
  comment, a quote, a list item, or an HTML comment, and the Anthropic noreply
  address.
- **Path rules** refuse environment files (`.env`, `*.env`, `.env.*`; only
  `.env.example` is allowed), key and certificate files (`*.pem`, `*.key`,
  `*.p8`, and the like), network captures and dumps (`*.har`, `*.sqlite`,
  `*.tfstate`), credentials files (`.netrc`, `.dev.vars`, service-account JSON),
  local agent state (`.claude/settings.local.json`, `.wrangler/`, `.audit/`),
  and any file over 1 MiB.
- **Never allowed.** Every credential rule, the token-shaped ones and the
  heuristic ones that read names and values (secret assignments, bearer, Basic,
  cookie, URL and connection-string credentials, the bare hex key, the recovery
  phrase), and the secret path rules are in a never-allowed set
  (`NEVER_ALLOWED`): neither an inline marker nor an allowlist entry can excuse
  them, and the allowlist validator rejects an entry for them. A false positive
  there is fixed by changing the rule, or by building the fixture from pieces at
  run time (as the scanner's own tests do), in review. The heuristic rules run
  on text, not on binary content.
- **Excusable rules** (hostnames, emails, repository links, account ids, AI
  attribution, paths) may carry `public-content: allow <rule> -- <reason>` on
  the line or the line above, or a path entry in
  `tools/public-content-allowlist.json`, which needs the rule, an exact path (or
  a prefix ending in `/`), and a reason of at least ten characters.
- **Hiding is a finding.** The text is **normalized before it is scanned**
  (compatibility forms folded, so full-width letters become ASCII; accents and
  other combining marks removed; invisible format characters removed: zero-width
  spaces and joiners, soft hyphens, bidirectional marks, a byte order mark; and
  the lookalike letters of other scripts folded to Latin: Cyrillic, Greek and
  Armenian letters that read as `a`, `e`, `o`, `p`, `c`, `x` and the rest, and
  the crossed and small-capital Latin ones, in `tools/confusables.ts`), and the
  unmodified text is scanned too. The AI-attribution rule also reads the text
  with digits and symbols taken as the letters they imitate (`Cod3x`, `C1aude`,
  with a `1` read as `l` and as `i`); no other rule does, since the same fold
  would break a key. The characters themselves are policed separately: an
  invisible, bidirectional or lookalike character in any tracked text file or
  file name is a finding of the source-hygiene check
  ([browser and data](./browser-and-data.md#how-each-rule-is-enforced)). A
  credential shape is also looked for **inside base64** (long runs that decode
  to mostly printable text, to a depth of two, with a bounded amount decoded per
  file) and **across a line break** (each pair of adjacent short lines joined,
  with and without a space). These findings are reported on the line where the
  text starts and are never excusable. Lines are scanned in overlapping windows,
  so a very long line is not skipped. A file with a NUL byte is never skipped:
  UTF-16 text, with or without a byte order mark (recognised by its NUL
  pattern), is decoded and scanned in full; other binary content is scanned for
  credential shapes; and a NUL in a file that is not of a known binary type
  (images, fonts, archives, and the like) is itself a finding, whatever its
  name.
- Output names the rule, the file, and the line, **never the matched text**.

### Honest limits

- In `--staged` mode the content comes from the index, but the **scanner and the
  allowlist are read from the working tree**. A change to `tools/` is therefore
  guarded by CODEOWNERS review and CI, not by the hook.
- The hook and the scanner can be bypassed locally; CI and the settings are the
  backstop, and they back up care without replacing it.
- The rules are patterns. A secret in a new shape passes until a rule is added.
  The recovery-phrase rule looks for the keyword first and then twelve short
  lowercase words; a phrase with no such word near it, or with the words before
  the keyword, is not caught (there is no word list in the repository). A secret
  split over more than two lines, hex- or otherwise encoded, encrypted, or
  wrapped in base64 more than twice, passes. The public-IP rule reads a
  four-part version number as an address unless the word right before it is a
  version label ("version", "ver", "release" or "v"); a word that merely ends in
  one (for example "server" or "driver") does not count. It is a hygiene rule,
  so a marker with a reason can excuse it.
- The heuristic rules read names and values: a short password under an
  unfamiliar name, or an internal hostname in free prose with no `host:` key or
  port, is not caught, and a placeholder that looks real is. They can be wrong
  in both directions, which is why they cannot be excused: fix the text.

## Errors and edge cases

A path argument that is not a file fails the run (a typo does not give a green
result). Symlinked directories (the agent adapters) are skipped in `--all` mode;
their targets are scanned under their real paths.

## Security

A secret that reached a commit is treated as leaked
([incident response](../../runbook/security/incident-response.md)): rotate
first.

## References

- [ADR-004](../../decisions/ADR-004-public-repo-hardening-and-content-policy.md),
  [content review runbook](../../runbook/security/content-review.md),
  [testing and CI](../testing-and-ci.md)
