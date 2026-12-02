# GitHub repository settings

## When to use

After the remote repository exists, before it is made or kept public, and
whenever settings are reviewed. These settings live in GitHub, not in the code,
so they are enabled **by hand** and re-checked at each release. Record the date
of the last review at the bottom.

## Prerequisites

- Admin rights on the repository and its organization.
- Two-factor authentication required for the organization and for every member
  with write access; security keys or passkeys preferred. This also matters for
  staff sign-in: Cloudflare Access trusts GitHub membership of the organization
  ([ADR-012](../../decisions/ADR-012-staff-authentication-through-cloudflare-access.md)),
  so the organization's 2FA is part of the admin panel's security.

## Steps

### Security features (Settings → Code security)

1. **Private vulnerability reporting:** on. It is the channel in
   [`SECURITY.md`](../../SECURITY.md).
2. **Secret scanning:** on, with **push protection** on, and with **non-provider
   patterns** and **validity checks** on where available.
3. **Dependency graph, Dependabot alerts, and Dependabot security updates:** on.
   Version updates come from
   [`.github/dependabot.yml`](../../.github/dependabot.yml).
4. **Code scanning:** CodeQL runs from the workflow `codeql.yml`; keep the
   default setup off to avoid duplicates.

### Branch ruleset on `main` (Settings → Rules)

Enforcement active, with the one documented bypass below, with:

- require a pull request before merging, with the **code owner's approval**
  ([`.github/CODEOWNERS`](../../.github/CODEOWNERS)), **dismiss stale approvals
  on new commits**, and **require conversation resolution**;
- require status checks to pass, with the single required check **`ci-ok`**, and
  branches up to date;
- require **signed commits** and **linear history**;
- **block force pushes** and **block deletion**;
- restrict creation of matching branches only if the team wants it.

**One code owner, and the admin bypass.** `.github/CODEOWNERS` names one code
owner, the maintainer, by their public GitHub handle (approved as public, as in
`se-client-kit`; the name "Intraverse" in the license and docs is approved the
same way). The ruleset requires a code owner's approval, and a person cannot
approve their own pull request, so a pull request the code owner authors has no
other code owner to review it: its merge **relies on the repository-admin
bypass** (only repository admins may bypass the ruleset, and a bypass is a
deliberate, logged act). The two approvals of the agent workflow (a human, then
the reviewer agent) still apply. A second owner, or an organization team, may be
added to CODEOWNERS later, which removes the need for the bypass.

### Actions (Settings → Actions)

- **Allowed actions:** restrict to the actions in the pinned list (GitHub-owned
  plus the specific third-party actions in the workflows).
- **Require actions to be pinned to a full-length commit SHA:** on.
- **Workflow permissions:** default token **read-only**; do **not** allow
  Actions to create or approve pull requests.
- **Fork pull request workflows:** require approval for **all outside
  contributors**; do not send secrets or write tokens to workflows from forks.
- Disable Actions caches or artifacts being used to carry secrets: none are
  needed.

### Other

- **No deploy secrets, cloud credentials, or tokens in this repository's secrets
  or variables.** Deployment lives elsewhere.
- Disable wikis and discussions unless needed; they are extra public surface.
- Require **2FA** for the organization (staff sign-in relies on it); review
  members, teams, and outside collaborators: team membership grants admin roles.
- Keep the **default branch** `main`; protect tags used for releases the same
  way.
- Enable **Scorecard** results to show in code scanning (the `scorecard.yml`
  workflow publishes them).

## Verification

- Open a test pull request from a branch: it cannot merge without the code owner
  and `ci-ok`.
- Try pushing a fake, obviously-invalid token pattern in a throwaway branch of a
  private fork: push protection blocks it. Never test with a real secret.
- `gh api repos/{owner}/{repo}` and the Settings pages match the list above.

## Troubleshooting

| Symptom                     | Cause and fix                                                      |
| --------------------------- | ------------------------------------------------------------------ |
| `ci-ok` never reports       | The required check name must equal the aggregate job's name.       |
| an action is blocked        | It is not in the allowed list or not pinned by SHA: add it by ADR. |
| a fork's PR shows no checks | A maintainer must approve the workflow run.                        |

## Escalation

Organization owners. A suspected compromise:
[incident response](./incident-response.md).

## References

- [`specs/security.md`](../../specs/security.md),
  [ADR-004](../../decisions/ADR-004-public-repo-hardening-and-content-policy.md)

Last reviewed: 2026-12-02. The repository was created, and the settings above
were applied and read back through the GitHub API, except the organization's
two-factor requirement, which that API call cannot read. Still to confirm in the
organization's own settings, by an organization owner: that two-factor
authentication is required for the organization.
