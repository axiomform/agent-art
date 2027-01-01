# Working on agent-art

Start with the [repository overview](README.md). Use the [CLI](scripts/agent-art.ps1)
and [skill](.agents/skills/agent-art/SKILL.md) from the checkout that owns the
change. Resolve both by path inside the [embedded copy](DEVELOPMENT.md#embed-agent-art-in-a-project).

## Choose an entry point

| Task | Start here |
| --- | --- |
| Decide how creators should model, revise, assemble or review work | [Design index](docs/design/README.md) and the relevant flow |
| Change the engine, CLI, session store or viewer | [Current architecture](ARCHITECTURE.md), then the affected module |
| Change a scene, patch, viewer response or capture format | [Viewer contracts](scripts/viewer/PROTOCOL.md) and the readers and writers of that data |
| Develop or run examples | [Setup](DEVELOPMENT.md), [task guides](docs/guides/README.md) and [Python API](API.md) |
| Create, revise or review an asset or scene | [agent-art skill](.agents/skills/agent-art/SKILL.md) |
| Write, reorganize or review documentation | [Development documentation skill](.agents/skills/development-docs/SKILL.md) |
| Review changes, stage or commit | [Git skill](.agents/skills/git/SKILL.md) |

## Working across components

- Check the [architecture](ARCHITECTURE.md) for who owns the state you
  change. For an architecture task, check the affected directories for an
  `ARCHITECTURE.ACCEPTED.md` and follow the [handoff guidance](.agents/skills/development-docs/SKILL.md#architecture-handoffs).
  A recorded decision alone gives no instruction to implement it.
- Run trusted recipes only. Blender executes Python from the recipe and
  its imports. Use a fresh output directory for experiments. Preserve the
  user's working sessions and any edits still in the viewer.
- For viewer changes, check [which files need a rebuild](viewer/DEVELOPMENT.md).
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
