# Documentation structure

## When to use

When you write or move a spec, ADR, runbook, or memory, or when a document
grows.

## Prerequisites

None.

## Steps

1. **Placement.** Behavior and contracts go in `specs/`; the design language in
   `DESIGN.md` and `specs/design-system/`; decisions in `decisions/` (one atomic
   ADR each, never rewritten, superseded by a new one); procedures in
   `runbook/`; agent orientation in `.ai/memories/`. There are no RFCs. See the
   placement table in [`.ai/README.md`](../../.ai/README.md).
2. **Keep documents short.** A spec or runbook stays **under 200 lines**. When
   one outgrows that, split it: a hub (`topic.md`) with a `## Contents` list
   linking a one-level folder of chunks (`topic/*.md`). The design system is the
   worked example ([`specs/design-system.md`](../../specs/design-system.md)). A
   long section becomes a chunk, never a second folder. Edit the chunk that owns
   the text and keep the hub's contents complete.
3. **Links** are relative and must resolve. Headings used as anchors keep their
   names; change an anchor and fix every link to it.
4. **Voice.** Persisted documents are normal prose: no terse chat voice.
5. **Unknowns** are `<!-- TODO -->` markers, never invented facts.
6. **Public repository.** No secrets, internal hostnames, personal data, or
   private links
   ([public-repo-hygiene](../../.ai/skills/public-repo-hygiene/SKILL.md)).
7. Run `pnpm check:public` and `pnpm format`.

## Verification

Check that every relative link resolves and that no spec or runbook exceeds 200
lines:

```sh
find specs runbook -name '*.md' | xargs wc -l | sort -n | tail
```

## Troubleshooting

| Symptom                       | Fix                                   |
| ----------------------------- | ------------------------------------- |
| a link is broken after a move | Fix the relative path and any anchor. |
| a document passed 200 lines   | Split into a hub and chunks.          |

## Escalation

Ask the documenter agent or a maintainer.

## References

- [`.ai/README.md`](../../.ai/README.md),
  [spec-drift-sync](../../.ai/skills/spec-drift-sync/SKILL.md)
