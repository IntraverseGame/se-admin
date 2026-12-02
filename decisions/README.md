# Decisions

Architecture decision records. An ADR is never rewritten; a later one supersedes
it. Status is `proposed` while a decision awaits confirmation, then `accepted`,
and `superseded by ADR-NNN` once a later decision replaces it. Template:
[`.ai/templates/adr.md`](../.ai/templates/adr.md).

| ADR                                                                | Title                                                                               | Status            |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ----------------- |
| [001](./ADR-001-toolchain-and-dependency-allow-list.md)            | Toolchain and dependency allow-list                                                 | accepted          |
| [002](./ADR-002-ui-stack.md)                                       | UI stack                                                                            | accepted          |
| [003](./ADR-003-agent-workflow-and-approvals.md)                   | Agent workflow, approvals, and no AI attribution                                    | accepted          |
| [004](./ADR-004-public-repo-hardening-and-content-policy.md)       | Public repository hardening and content policy                                      | accepted          |
| [005](./ADR-005-admin-security-model.md)                           | Admin security model                                                                | superseded by 012 |
| [006](./ADR-006-single-app-workspace-layout.md)                    | Single-app workspace layout                                                         | superseded by 010 |
| [007](./ADR-007-cloudflare-security-audit-skill.md)                | Cloudflare security-audit skill, pinned and not vendored                            | accepted          |
| [008](./ADR-008-design-language-and-token-only-styling.md)         | Design language and token-only styling                                              | accepted          |
| [009](./ADR-009-hosting-on-cloudflare-pages.md)                    | Hosting on Cloudflare Pages with a same-origin API proxy                            | accepted          |
| [010](./ADR-010-flat-single-package-layout.md)                     | Flat single-package layout                                                          | accepted          |
| [011](./ADR-011-ddd-and-clean-architecture-in-the-frontend.md)     | Domain-driven design and clean architecture in the frontend                         | accepted          |
| [012](./ADR-012-staff-authentication-through-cloudflare-access.md) | Staff authentication through Cloudflare Access with GitHub, roles from GitHub teams | accepted          |
