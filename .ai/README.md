# .ai — agent knowledge layer

Map of the AI-oriented layer. It **consumes and references** the root-level
project knowledge (`specs/`, `decisions/`, `runbook/`, `DESIGN.md`,
`CONTRIBUTING.md`) and never duplicates it. If all AI tooling were removed,
those root-level sources would still stand on their own.

Entry point for agents: [`AGENTS.md`](../AGENTS.md). Tool adapters (`CLAUDE.md`,
`.opencode/skills`, `.claude/skills`, `.omp/skills`, `.agents/skills`,
`.claude/agents`, `.opencode/agents`, `.omp/agents`) are pointers into this
layer and must never contain content.

**Approval gate:** no agent stages, commits, or pushes on its own. A change is
eligible only after a human approves it and then the reviewer agent approves it
(ADR-003). The pr-shepherd posts to a pull request only after a human confirms
the exact text. Workflow and per-tool invocation:
[CONTRIBUTING.md#using-the-role-agents](../CONTRIBUTING.md#using-the-role-agents).

**Questions:** an agent blocked on an open question or a decision asks the human
rather than guessing: [AGENTS.md](../AGENTS.md#asking-the-human), procedure in
[`ask-the-human`](./skills/ask-the-human/SKILL.md).

**Public repository:** everything here is world-readable. No secrets, internal
hostnames, dashboard links, personal data, or private-repository internals, in
memories included
([`public-repo-hygiene`](./skills/public-repo-hygiene/SKILL.md)).

## Placement rules

| Location                | Holds                                      | Test question                                                        |
| ----------------------- | ------------------------------------------ | -------------------------------------------------------------------- |
| `specs/`                | current behavior, contracts, invariants    | Is this what the system is supposed to do?                           |
| `DESIGN.md`             | the design language's entry point          | Is this the language itself?                                         |
| `decisions/`            | accepted or proposed decisions (ADRs)      | Does it document _why_?                                              |
| `runbook/`              | how to develop, secure, release            | Would a human need it with no AI tooling?                            |
| `.ai/memories/`         | durable context that helps an agent orient | Does it help an agent decide, without being a contract or procedure? |
| `.ai/memories/working/` | unresolved or in-flight context            | Is it still active or unresolved?                                    |
| `.ai/skills/`           | how to perform a reusable class of task    | Is it a repeatable workflow?                                         |
| `.ai/agents/`           | role-specific behavior and boundaries      | Does it apply to one role only?                                      |
| `.ai/templates/`        | templates for maintaining this layer       | —                                                                    |

There are no RFCs in this repository: a spec holds behavior, an ADR holds a
decision (status `proposed` while contested).

**Precedence** when sources disagree: explicit developer instructions >
code/config > specs > decisions > runbook > memories > working memories > agent
assumptions. Fix or flag the lower source and mention it in your report.

**Rules:** single source of truth, link don't copy; memories describe the
present, not history; no secrets, internal hostnames, or dashboard links.

## Index

Load only what the task needs.

### Memories (`memories/`)

- [`overview.md`](./memories/overview.md): what the app is, the layout, the
  backend boundary. Read first.
- [`architecture.md`](./memories/architecture.md): the module layers, import
  direction, data flow. Before changing structure.
- [`conventions.md`](./memories/conventions.md): TypeScript, React, errors,
  money, logging. Before writing code.
- [`security.md`](./memories/security.md): the controls that must stay intact.
  Before anything security-relevant.
- [`design.md`](./memories/design.md): the design language and token rules.
  Before any UI change.
- [`testing.md`](./memories/testing.md): test levels and how to add one.
- [`development-workflow.md`](./memories/development-workflow.md): worktrees,
  approvals, scripts, PRs.
- [`working/README.md`](./memories/working/README.md): lifecycle of in-flight
  memories.

### Skills (`skills/`)

- [`design-system`](./skills/design-system/SKILL.md): build or change any UI.
- [`add-a-module`](./skills/add-a-module/SKILL.md): add a bounded context in
  four layers, wire it, compose it in a page; the walk-through for the first
  feature.
- [`react`](./skills/react/SKILL.md): React 19 function components, safe
  rendering, error boundaries, Testing Library.
- [`react-hooks`](./skills/react-hooks/SKILL.md): rules of hooks, when not to
  use an effect, TanStack Query, Form, and Table patterns.
- [`tailwind`](./skills/tailwind/SKILL.md): Tailwind v4 CSS-first, token
  utilities only, `cn()` and `cva`.
- [`vite`](./skills/vite/SKILL.md): the Vite 8 build, env policy, headers file.
- [`add-a-dependency`](./skills/add-a-dependency/SKILL.md): ADR, allow-list,
  release age.
- [`public-repo-hygiene`](./skills/public-repo-hygiene/SKILL.md): what never
  goes in this public repository; synthetic fixtures; the scanner.
- [`security-audit`](./skills/security-audit/SKILL.md): Cloudflare's audit
  skill, pinned and fetched outside the repository.
- [`write-tests`](./skills/write-tests/SKILL.md): unit, component, tools,
  headers.
- [`prd-to-spec`](./skills/prd-to-spec/SKILL.md): turn a rough PRD into a spec
  and an ADR.
- [`spec-drift-sync`](./skills/spec-drift-sync/SKILL.md): reconcile code and
  specs before merge.
- [`shepherd-a-pull-request`](./skills/shepherd-a-pull-request/SKILL.md): work a
  pull request on GitHub with `gh`.
- [`ask-the-human`](./skills/ask-the-human/SKILL.md): raise a question or
  decision with options and a recommendation.

### Agents (`agents/`)

Order: documenter → (designer, for UI work) → implementer → **human review** →
reviewer → commit (on request). On the pull request, on request: pr-shepherd. On
request, before first publication and before each release: security-auditor.

- [`documenter.md`](./agents/documenter.md): PRD → specs and ADRs; keeps
  knowledge in sync.
- [`designer.md`](./agents/designer.md): owns the design language and the
  design-system specs; component specs and token changes before the implementer;
  reviews UI against it; never edits app code.
- [`implementer.md`](./agents/implementer.md): staff-level frontend engineer;
  code and tests; stops for human review.
- [`reviewer.md`](./agents/reviewer.md): architecture, security, design system;
  the final gate after human approval.
- [`pr-shepherd.md`](./agents/pr-shepherd.md): works a pull request on GitHub
  under the person's `gh` account; drafts, posts on confirmation, never
  approves.
- [`security-auditor.md`](./agents/security-auditor.md): read-only audit of this
  repository; findings never committed.

### Templates (`templates/`)

[`memory.md`](./templates/memory.md),
[`working-memory.md`](./templates/working-memory.md),
[`skill.md`](./templates/skill.md), [`agent.md`](./templates/agent.md),
[`spec.md`](./templates/spec.md), [`adr.md`](./templates/adr.md),
[`runbook.md`](./templates/runbook.md).
