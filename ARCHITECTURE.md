# agent-art architecture

An embedded checkout pins two independent engines at one Git revision.
The host selects the engine at each invocation. A machine that only
builds drawings needs no Blender installation. Model creation and scene
review have no dependency on a drawing environment.

## Process and file boundaries

```text
scripts/agent-art.ps1
    2d  →  engines/2d/scripts/cli.ps1  →  local CPython venv  →  Build/2d/
    3d  →  engines/3d/scripts/cli.ps1  →  Blender or local review  →  Build/3d/
```

The [dispatcher](scripts/agent-art.ps1) selects a literal engine directory.
It forwards remaining PowerShell arguments, output and the exit status.
Only the selected engine parses its commands, validates its dependencies
or runs a recipe. [Setup](scripts/setup.ps1) uses the same route.
[Verification](scripts/verify.ps1) can run an individual suite or check
the boundary between engines.

| Owner | State and decisions |
| --- | --- |
| Checkout | Selector names, CLI path, [skill routing](.agents/skills/agent-art/SKILL.md), embedding instructions and isolation checks |
| [2D engine](engines/2d/ARCHITECTURE.md) | Python environment, ordered canvas operations, sampling, pixel output and drawing reports |
| [3D engine](engines/3d/ARCHITECTURE.md) | Blender, geometry, model exports, sessions, scenes, viewer service, browser bundle and capture contracts |
| Host | Trusted recipes and their dependencies, art direction, explicit output paths and publication |

Each engine owns its `agentart` package. The two source roots belong to
different Python processes. Never put both on one import path. Keep
renderer dependencies, caches, build settings and tests local to the
owning engine. An engine must not import or launch the other engine,
probe its installation or write to its workspace.

## Contracts

The common probe is `<engine> doctor -Json`. Check the exit status and
`ok`. On success, `engine` identifies the selected engine and `agentart`
provides `repository`, `engine_root`, `entry` and `skill` as absolute paths.
Consult the selected engine for runtime details and other commands.

Each engine defines its own recipe result, report schema, validation
and review workflow. A filename such as `Report.json` has meaning only
within its owner's output directory. Choose distinct output directories
when overriding the defaults. A host combining the results runs each
engine separately and passes explicitly published files between steps.
Avoid sharing live objects or mutating another engine's stored revisions.

[Isolation checks](TESTING.md#isolation) run embedded copies with one
engine removed. Changes confined to one engine should pass its own suite
without the other engine's runtime or dependencies.
