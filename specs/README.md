# Specs

Current behavior and contracts: the source of truth. Implementation follows the
specs, and a change to behavior updates its spec in the same pull request
([AGENTS.md](../AGENTS.md#spec-driven-development-mandatory)). Decisions and
their rationale are in [`../decisions/`](../decisions/). There are no RFCs.

## Table of contents

- [Admin app](./admin-app.md): structure and layering (modules by domain),
  routing, data layer, screen states.
- [Admin API contract](./admin-api-contract.md): how the app talks to the
  backend; **open**.
- [Design system](./design-system.md): the design language, tokens, components,
  data visualization, layout, accessibility; entry point
  [DESIGN.md](../DESIGN.md).
- [Security](./security.md): threat model and principles, with chunks for staff
  identity and session, headers, browser and data, supply chain and workflows,
  and public content.
- [Testing and CI](./testing-and-ci.md): test levels, repository checks, CI
  jobs.

Each spec separates what is **implemented** from what is **planned**. A document
over 200 lines becomes a hub and chunks
([docs runbook](../runbook/development/docs.md)).
