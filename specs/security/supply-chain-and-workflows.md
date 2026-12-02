# Supply chain and workflows

Part of the [security spec](../security.md).

## Purpose

How dependencies and GitHub Actions are kept from becoming the way in.

## Scope

**Implemented:** `pnpm-workspace.yaml` settings,
`tools/check-dependency-allowlist.ts` (with the lockfile, workspace-settings and
script checks), the workflow linter, the server-side commit-message check,
Dependabot, and the CI security workflows.

## Contract

### Supply chain

- Dependencies are saved at exact versions; a version must be at least **7 days
  old** (`minimumReleaseAge`, strict); **lifecycle scripts are off**
  (`allowBuilds`, `strictDepBuilds`); `trustPolicy: no-downgrade`; the lockfile
  is installed with `--frozen-lockfile --ignore-scripts`. The repository is one
  package; `pnpm-workspace.yaml` only holds these pnpm settings
  ([ADR-010](../../decisions/ADR-010-flat-single-package-layout.md)).
- The **allow-list** (`tools/allowed-dependencies.json`, read by
  `tools/check-dependency-allowlist.ts`) fails the build on any dependency
  outside
  [ADR-001](../../decisions/ADR-001-toolchain-and-dependency-allow-list.md), a
  non-exact version, peer or optional dependencies, bundled dependencies, a
  lifecycle script, or a weakened workspace setting. It also checks:
  - **`pnpm-workspace.yaml` by an allow-list of keys:** only
    `minimumReleaseAge`, `minimumReleaseAgeStrict`, `allowBuilds`,
    `strictDepBuilds`, `trustPolicy`, `trustPolicyExclude`, and `savePrefix`
    exist, each written once, as a plain top-level key. Any other key is
    refused, so an exclusion, an override, a patch, a registry, a hook, a
    catalog, `configDependencies`, `blockExoticSubdeps`, and every future
    setting need an ADR and an entry in `tools/workspace-settings.ts`. Their
    values are checked too, `trustPolicyExclude` may hold only the one
    documented exception (`chokidar@4.0.3`), and every `allowBuilds` entry is
    the literal `false` (`true` needs an ADR; `"true"`, `yes`, `on`, `1`, or no
    value is refused, so no other spelling of a boolean can enable a script).
  - **`package.json`:** no `pnpm`, `overrides`, `resolutions`, or
    `bundleDependencies` field; any setting in a tracked `.npmrc`; and a
    pnpmfile.
  - **The lockfile** (`tools/lockfile-policy.ts`), which `--frozen-lockfile`
    trusts: every package resolves to exactly `{integrity: sha...}` (no tarball
    URL, git source, directory, link, or workspace source, and none without an
    integrity hash), no URL appears anywhere, and only the sections pnpm writes
    for one package are present (no `overrides`, patch, or hook entries). **A
    name is never an alias for another package:** each direct dependency in the
    lockfile restates `package.json` exactly (the specifier is the version
    written there, and the resolved version is that version followed by nothing
    or by peers in parentheses; a dependency on one side only is refused), and
    every dependency a snapshot lists is a plain version (digits first), never
    `other-name@1.2.3`, an `npm:` form, a link, or a git source. Package keys
    are `name@version` with a plain version. **Peer suffixes** in a version or a
    key are read as a grammar, `(name@plain-version)` with the same suffixes
    nested inside, and nothing else: any other text in the parentheses is
    refused. **Flow collections** are refused unless they are one of the shapes
    pnpm writes (`resolution: {integrity: ...}`, `cpu`, `os`, `libc`, `engines`,
    and an empty `{}`), so `dependencies: {react: other@1.0.0}` fails instead of
    carrying a dependency the block checks never read.
  - **The commands** (`tools/script-policy.ts` and `tools/script-allowlist.ts`):
    a `scripts` value or wireit `command` runs only what the **allow-list**
    lists, in the shape listed: `wireit`, `vite` (build or preview), `vitest`,
    `oxlint`, `oxfmt`, `stylelint`, `tsc`, `tsx` or `node` on a script under
    `tools/`, `pnpm audit` with read-only flags, the one `find` of the
    `clean:cache` script (exactly that command: not `-delete`, not another
    filter, not another action), and `git config core.hooksPath .githooks`. An
    argument that leaves the checkout (`..` as a path segment, an absolute or a
    home path) is refused. Every command in a chain (`&&`, `||`, `;`, `|`, `&`,
    a newline) is judged on its own; a subshell, backticks, `$` expansion, a
    redirect, a backslash, a leading variable assignment, `NODE_OPTIONS`, a URL,
    and an option that loads code (`--require`, `--import`, `--eval`,
    `--registry`) are refused. Anything not listed (`pnpm create`, `deno run`,
    `corepack prepare`, `sh ./x.sh`, another interpreter) is refused, and a new
    command is a reviewed edit to the list. **The gate scripts are pinned to
    their exact text** (`tools/script-pins.ts`, `tools/pinned-commands.json`):
    every `scripts` value, every wireit `command`, and the `dependencies` of the
    tasks that chain gates are written out with a reason, so a flag edited in
    `lint:ts`, a configuration swapped for a lenient one, or a gate dropped from
    `check` is a failing test, not something the shape check could tell. A new
    script, task command or chain that is not in the file is a finding, a stale
    pin is a finding, and only the root `package.json` may have scripts. The
    rest of `package.json` is closed too (`tools/manifest-policy.ts`): a wireit
    task may set only `command`, `dependencies`, `files`, `output`,
    `packageLocks`, `clean` and `env`, so `service` and any other field is
    refused; `env` reaches the command (`NODE_OPTIONS` there loads code without
    touching the pinned text), so the only `env` allowed is `NODE_ENV` read from
    the caller on `build`, and a task that loses it is a finding; the top-level
    keys are a closed list (`name`, `version`, `private`, `type`, `description`,
    `scripts`, `wireit`, `dependencies`, `devDependencies`, `engines`,
    `packageManager`), and `private`, `type`, `engines` and `packageManager`
    (the pnpm version and its hash) are pinned to their exact values, so
    `devEngines` (which can make the package manager download a runtime),
    `volta`, `config`, `imports`, `exports`, `bin`, `publishConfig` and the like
    are refused. The task `files`, `output`, `clean` and `packageLocks` fields
    only decide what wireit may skip from its cache and are not pinned; CI
    starts from a clean cache. The deny rules still run on top and name what is
    known to be wrong: fetching and running a package outside the lockfile
    (`npx`, `dlx`, `bunx`), downloads, inline code, a dependency change, an
    installer outside the lockfile, an install or trust gate turned off, and git
    history or privileges.
- Dependabot updates with a 7-day cooldown. CI also runs **dependency-review**
  on pull requests, **CodeQL**, **OpenSSF Scorecard**, and a weekly
  **`pnpm audit`**.
- The repository holds no deploy credential.

### GitHub Actions rules

Enforced by `tools/check-workflows.ts` (`pnpm check:workflows`, also a CI job)
over `.github/workflows` and `.github/actions`:

- every `uses:` is local or pinned by a full 40-character commit SHA, **and its
  owner is allowed**: `actions`, `github`, `pnpm`, or `ossf`. A SHA proves the
  code is the code that was reviewed, not that its owner is trusted, so any
  other owner needs an exact `owner/repo` entry in `ALLOWED_ACTIONS`
  (`tools/workflow-policy.ts`) with the reason, and today there is none;
  `actions/checkout` sets `persist-credentials: false` **under its own `with:`**
  (not in `env:`, not on another step, not in a comment);
- every workflow file is registered in `TRIGGER_GRANTS`
  (`tools/workflow-triggers.ts`) with the events it may run on, chosen from
  `pull_request`, `push`, `schedule`, and `workflow_dispatch`, and `push` is
  limited to `branches: [main]` and nothing else. Every spelling of `on:` is
  read (a scalar, a flow list, a block list, indented or at the key's own
  indent, and a mapping), so an event cannot hide in a list. `issue_comment`,
  `repository_dispatch`, `release`, `pull_request_review_comment`,
  `pull_request_target`, `workflow_run`, and every other event are on no list,
  so they are refused; an unregistered workflow runs on nothing;
- `runs-on` is exactly one of `ubuntu-latest`, `ubuntu-24.04`, and
  `ubuntu-22.04` (`HOSTED_RUNNERS` in `tools/workflow-policy.ts`): not an
  expression, a group, a list, a pattern such as `ubuntu-evil` (a self-hosted
  runner can carry any label), or `self-hosted`;
- the top level is exactly `permissions: {}`; every job has its own
  `permissions` and `timeout-minutes`; a **write** permission is allowed only
  where `tools/workflow-policy.ts` lists it for that workflow file with its
  reason (today: `security-events` for CodeQL and Scorecard, `id-token` for
  Scorecard), and only on `pull_request` where the entry says so (CodeQL's
  `security-events`); `write-all` and `contents: write` never. A permission
  value is read after unquoting, and must be `read`, `write`, or `none`; a
  shorthand such as `read-all` is refused;
- no `pull_request_target`, no `workflow_run`, no `secrets: inherit`, no
  self-hosted runner, no `secrets.*` other than `GITHUB_TOKEN` (the repository's
  workflows use none);
- no `${{ }}` expression inside a `run:` or `script:` (pass it through `env:`);
  no download piped into a shell; no `npx` or `npm install`; `pnpm install` only
  with `--frozen-lockfile --ignore-scripts`; no `pnpm dlx`, `bunx`, or
  `yarn dlx`; no installer outside the lockfile (`pip`, `go install`,
  `yarn add`, `cargo install`, `gem install`, `brew install`, `apt-get install`,
  a global `pnpm` or `npm` install, and the like); no download piped into an
  interpreter, run through process substitution, `eval`,
  `python -c "$(curl ...)"` or any `$(curl ...)`, or saved and then run by a
  shell or another interpreter (`curl -o` then `bash`, `python3`, `node`,
  `ruby`, or `chmod +x`); no mention of `GITHUB_ENV` or `GITHUB_PATH`, and no
  `tee` into `GITHUB_OUTPUT`; no `secrets[...]`, `toJSON(secrets)`, or other use
  of the whole `secrets` object; every `container:` and `image:` pinned by a
  sha256 digest, and every `docker run` the same;
- **the linter is closed by default.** It reads lines and indentation, without a
  YAML parser (that would be a new dependency), and it refuses what it cannot
  read rather than passing it: a flow-style mapping, a flow-style `on:` or
  `uses:`, a quoted key or a space before a colon, an anchor, alias or merge
  key, an expression that spans lines, a job name that is not alone on its line,
  indentation below the job names, a dash alone on its line, a tab, a second
  document, a repeated top-level key, and a workflow with no `on:` or `jobs:` it
  can find. **A key whose value is not on its line is refused** unless it is a
  known parent (`with`, `env`, `permissions`, `steps`, `jobs`, `strategy`,
  `matrix`, `needs`, an event name, and the like) or a name the author chose
  under `jobs`, `services`, `matrix`, `inputs`, or `outputs`, or a long value
  wrapped onto the next line under `env` or `with` (where a formatter puts it).
  So `uses:` with its action on the next line, or `contents:` with `write` on
  the next line, cannot hide from a rule that reads one line. `permissions: {}`
  is the one accepted flow form. Comments are stripped before a rule reads a
  line (a trailing comment is read correctly), so a comment can neither satisfy
  a rule nor hide a key; the text of a script is read whole, comments included.
- the **`commit-messages`** job (`tools/check-commit-messages.ts`) is the
  server-side twin of the `commit-msg` hook: it reads the range **one commit at
  a time** by id (`git rev-list`, then `git cat-file commit <id>`), so no
  control character in one message can change where another starts or hide text
  from the check; the ids are validated as hex, and anything unexpected fails
  the check. With no usable base (a first push, a new branch, a dispatch) it
  reads the **whole history** of the head, up to 5000 commits, and refuses a
  longer one rather than cutting it. It also checks the **author and committer
  identity** of each commit (name and address, as whole words) against the tool
  names, `agent`, and the vendors' domains, and refuses an identity line it
  cannot read; a person whose name is a tool's name commits under another name
  or has an exact entry in `IDENTITY_ALLOWED` with the reason (`ai` and `llm`
  are too generic to count in a name). It runs on pull requests (including when
  the title or body is edited), on pushes to `main`, and on a manual dispatch,
  and checks the title and body too. The rule is the hook's, widened in CI: the
  hook and the check match attribution anywhere in a line (a sentence, a quoted
  line, a trailer such as `Reviewed-by:` or `Signed-off-by:` naming a tool,
  "with the help of", "powered by"), and the check also folds compatibility
  forms, removes accents and combining marks, drops invisible characters, folds
  the lookalike letters of other scripts (Cyrillic, Greek, Armenian and the
  crossed or small-capital Latin ones) to Latin, and reads a tool spelled with
  digits or symbols (`Cod3x`, `C1aude`) before matching, which a shell hook
  cannot do, so CI is the stronger twin. The digit reading is used only by the
  attribution rules (it would break a key if applied to a credential rule), and
  it is a cheap fold, not a promise: other ASCII disguises (a space or a dot
  between the letters) pass;
- the aggregate job **`ci-ok`** fails unless every other job succeeded; it is
  the one required status check of the branch ruleset.

## Errors and edge cases

The linter cannot prove a workflow safe; it refuses what it cannot read, and
review covers the rest. A new workflow shape that the rules cannot read is
simplified, not exempted. A new event, action owner, or write permission is an
entry in `tools/workflow-triggers.ts` or `tools/workflow-policy.ts`, reviewed
like any security change. The commit-message rule is a set of patterns: a credit
that names no tool in its list, or one written in another language, passes, and
review covers it. Shell is read by pattern: a download-and-run split across
commands in a way the patterns do not see passes, so a script that uses `curl`
or `wget` at all gets a close read in review.

## Security

A weaker rule, an unpinned action, or a broader permission is a **Block** in
review.

## References

- [ADR-001](../../decisions/ADR-001-toolchain-and-dependency-allow-list.md),
  [ADR-004](../../decisions/ADR-004-public-repo-hardening-and-content-policy.md),
  [add-a-dependency](../../.ai/skills/add-a-dependency/SKILL.md)
