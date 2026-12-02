---
description: Lifecycle rules for in-flight (working) memories.
last-verified: 2026-12-02 (initial scaffold)
---

# Working memories

A working memory holds context that is still unresolved: an investigation, a
blocked task, a hand-off. Use the
[working-memory template](../../templates/working-memory.md).

## Lifecycle

1. Create one only for context that must survive the session and is not yet a
   spec, ADR, or runbook entry. Name it after the branch or issue.
2. Keep `status` current: `active`, `blocked`, or `ready-to-promote`.
3. Before merging the branch it is tied to, resolve it: promote the durable parts
   to a spec, ADR, runbook, memory, or skill, then delete the file.
4. Never put secrets, internal hostnames, personal data, or an unreleased
   security finding in one. This repository is public.
