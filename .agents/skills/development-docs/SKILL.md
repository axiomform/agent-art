---
name: development-docs
description: Write, reorganize or review agent-art design documents, user guides, development references and their links to the installed creative skill.
---

# Maintain agent-art documentation

Start with the question the change answers. Follow the relevant link from
[project guidance](../../../AGENTS.md) and update the section that owns the
decision. Keep one full explanation and link to it where a reader needs it.

## Choose the owner

| Reader needs to know | Maintain it in |
| --- | --- |
| What works today and where to start | [Repository overview](../../../README.md) |
| Why a creator would choose a model, session or scene | [Design topics](../../../docs/design/README.md) |
| What the creator can observe across several steps | [Design flows](../../../docs/design/FLOWS.md), linking to the decisions they exercise |
| How to perform a task with the CLI or browser | [Task guides](../../../docs/guides/README.md) |
| Which Python operation to call, what it consumes and what a build reports | [Python API](../../../API.md), with a working example or caller |
| Which component owns state and when other components can read it | [Architecture](../../../ARCHITECTURE.md) for shared behavior, the nearest module architecture for local decisions |
| What a scene author, CLI and browser must agree on | [Viewer contracts](../../../scripts/viewer/PROTOCOL.md) |
| How to install, build or check a change | [Setup](../../../DEVELOPMENT.md), [viewer development](../../../viewer/DEVELOPMENT.md) and [test scenarios](../../../TESTING.md) |
| How an agent protects work, reviews output and delivers it | [Creative skill](../agent-art/SKILL.md) and its task references |

Describe design intent separately from current behavior. Mark unresolved
choices explicitly when they matter. A walkthrough illustrates a decision.
A test result requires evidence from a run.

For example, a change to layout edits can affect what survives a reload,
which fields a patch carries and what happens to a stale patch. Check the
[scene design](../../../docs/design/SCENES.md), [editing instructions](../../../docs/guides/SCENES.md#edit-a-layout),
[patch contract](../../../scripts/viewer/PROTOCOL.md#layout-patch) and
[existing checks](../../../tests/test_viewer.ps1). Update only the decisions
and directions that changed.

## Architecture handoffs

When an agreed change needs to pass to a later implementation session,
keep one temporary `ARCHITECTURE.ACCEPTED.md` beside the owning architecture.
Explain the reason, the decision it replaces, affected boundaries, remaining
work and observable outcomes. Use a common parent for cross-module changes.
Keep speculative ideas in design discussions and permanent links pointed
at the current documentation.

When asked to implement the decision, compare it with the code first.
After verification, document delivered behavior in the current architecture,
contracts, guides and checks as appropriate. Keep only pending scope in the
handoff. Remove it when complete or explicitly cancelled.

## Review a change

- Check commands from their stated working directory. Trace one real
  example from input to output, including which file the next build reads.
  For an API change, check a caller and its cleanup.
- Inspect files with `git ls-files --cached --others --exclude-standard`.
  Check relative paths with exact case, heading anchors and incoming links.
  Search for the old filename and title in plain text, including skill references.
- Walk the changed task from the [homepage](../../../README.md) and
  [project guidance](../../../AGENTS.md). Keep links in the installed
  creative skill inside its directory. For checkout documentation, use a path under
  `agentart.repository` from `doctor -Json`.
- Record the checks performed and what remains unverified in the change
  summary. Keep temporary review notes out of permanent guides.
