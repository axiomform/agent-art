# Working on agent-art

Start with the [repository overview](README.md). Use the [CLI](scripts/agent-art.ps1)
and [skill](.agents/skills/agent-art/SKILL.md) from the checkout that owns the
change. Resolve both by path inside the [embedded copy](DEVELOPMENT.md#embed-agent-art-in-a-project).

## Choose an entry point

| Task | Start here |
| --- | --- |
| Change routing, embedding or engine boundaries | [Architecture](ARCHITECTURE.md), [setup](DEVELOPMENT.md) and [isolation](TESTING.md#isolation) |
| Change 2D drawing, rendering or PNG output | [2D guidance](engines/2d/AGENTS.md) and [2D API](engines/2d/API.md) |
| Change 3D models, sessions, scenes or viewer contracts | [3D guidance](engines/3d/AGENTS.md) and [design index](engines/3d/docs/design/README.md) |
| Develop or run examples | [Setup](DEVELOPMENT.md), then the [2D](engines/2d/README.md) or [3D](engines/3d/README.md) workflow |
| Create, revise or review a drawing, model or scene | [agent-art skill](.agents/skills/agent-art/SKILL.md) |
| Write, reorganize or review documentation | [Development documentation skill](.agents/skills/development-docs/SKILL.md) |
| Review changes, stage or commit | [Git skill](.agents/skills/git/SKILL.md) |

## Working across components

- Check the [architecture](ARCHITECTURE.md) for who owns the state you
  change. For an architecture task, check the affected directories for an
  `ARCHITECTURE.ACCEPTED.md` and follow the [handoff guidance](.agents/skills/development-docs/SKILL.md#architecture-handoffs).
  A recorded decision alone gives no instruction to implement it.
- Select `2d` or `3d` explicitly. Keep runtime selection, imports,
  dependencies and artifact contracts within the selected engine.
- Run trusted recipes only. Each engine executes Python from the recipe and
  its imports. Use a fresh output directory for experiments. Preserve the
  user's working sessions and any edits still in the viewer.
- For viewer changes, check [which files need a rebuild](engines/3d/viewer/DEVELOPMENT.md).
  Keep the checked-in bundle in sync with its sources.

## Verification and documentation

Choose [checks for the affected behavior](TESTING.md). Report what you
ran and any gaps. For documentation-only changes, check the affected
routes, links, commands and claims against the checkout.

Keep repository prose in English and quote actual viewer labels in Chinese.
Use `agent-art` for the project, `./scripts/agent-art.ps1` for commands from
the checkout root and `agentart` for the Python package.
When a decision, workflow or contract changes, update its owning page and
any entry points that direct readers to it.
