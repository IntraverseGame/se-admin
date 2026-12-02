## What and why

<!-- One logical change. Link the spec / ADR / issue this implements. Use `Closes #N` for each issue it delivers. -->

## How it was verified

<!-- Commands run (e.g. `pnpm check`) and results. For UI: both themes checked. -->

## Checklist

- [ ] `pnpm check` passes locally (format, lint, typecheck, tests, allow-list,
      content scan, workflow lint, headers, design rules, build).
- [ ] **Spec Drift Synchronization:** code and `specs/` agree; any behavior
      change updates the spec in this PR.
- [ ] Memories in `.ai/memories/` updated if architecture, conventions, testing,
      security, design, or operations changed; linked working memories resolved.
- [ ] Specs created or updated; hard-to-reverse or contested decisions recorded
      as ADRs in `decisions/`.
- [ ] Runbooks in `runbook/` match reality.
- [ ] Tests added at the right layer: domain, application (fakes of ports),
      infrastructure (fakes of the browser), presentation, page, tools, or
      headers, as the change needs.
- [ ] Architecture holds (ADR-011): inward imports only, no module imports
      another module, modules named for a domain, UI components fetch no data,
      server data validated in an infrastructure mapper.
- [ ] **Design system:** tokens only (no colour literal outside `tokens.css`, no
      palette class, no arbitrary colour value); `src/shared/ui` reused or the
      new component is in `specs/design-system/components.md`; light and dark
      checked; keyboard and focus ring work.
- [ ] **Security:** no weakened header, lint rule, scanner rule, or workflow
      permission; no dangerous sink (`dangerouslySetInnerHTML`, `eval`); no
      token or personal data stored, logged, or put in a URL; destructive
      actions confirm and send an idempotency key.
- [ ] Money amounts are strings or `bigint`.
- [ ] **Public repository:** no secrets, tokens, keys, internal hostnames,
      dashboard links, account identifiers, personal data, real staff, player,
      or partner data, local paths, private repository links, or unpublished
      backend internals (`pnpm check:public` passes).
- [ ] No new dependency, or an ADR justifies it; no lifecycle script enabled;
      any new GitHub Action is pinned by full commit SHA.
- [ ] Approved by a human reviewer, then by the reviewer agent, before it was
      committed (ADR-003).
- [ ] No attribution to an AI model or agent in the commits, this description,
      the code, or the docs.

See [`AGENTS.md`](../AGENTS.md) for the mandatory actions and
[`CONTRIBUTING.md`](../CONTRIBUTING.md#development-flow) for the flow.
