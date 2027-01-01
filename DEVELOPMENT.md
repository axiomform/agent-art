# Set up agent-art

Use PowerShell 7 from a trusted checkout. Run setup for the engines you
use. Each command verifies the selected runtime and keeps its files under
this checkout's ignored `Build/` directory. No PATH or user skill changes
are needed.

| Engine | Setup from the checkout root | Runtime selection |
| --- | --- | --- |
| 2D | `./scripts/agent-art.ps1 2d setup` | [CPython, virtual environment and locked wheels](engines/2d/DEVELOPMENT.md) |
| 3D | `./scripts/agent-art.ps1 3d setup` | [Pinned Blender or explicit executable](engines/3d/DEVELOPMENT.md) |

For scripts that select an engine by name, `./scripts/setup.ps1 -Engine 2d`
and `./scripts/setup.ps1 -Engine 3d` forward the corresponding setup command.
Use [verification](TESTING.md) when changing the tools.

## Embed agent-art in a project

To add the tool once, run from the host project's root.

```powershell
git submodule add https://github.com/axiomform/agent-art.git Tools/agent-art
```

Record `.gitmodules` and the submodule revision in the host. For a fresh
clone of a project that already embeds the tool, initialize the recorded
copy and select its CLI by path.

```powershell
git submodule update --init -- Tools/agent-art
$aa = (Resolve-Path -LiteralPath ./Tools/agent-art/scripts/agent-art.ps1).Path
& $aa 2d setup
& $aa 2d doctor -Json
```

For a 3D project use `& $aa 3d setup` and `& $aa 3d doctor -Json`.
Direct the project's agents to `Tools/agent-art/.agents/skills/agent-art/SKILL.md`.
Use the CLI and skill from the same checkout. Each doctor response locates
the matching API under `agentart.engine_root`. Run checkout examples after
changing to `./Tools/agent-art`. Resolve host inputs and outputs relative
to the host script when calling the tool from another working directory.

## Update the embedded copy

Select the desired submodule revision, check each engine the host uses
and run a host build before recording the new pointer. Rerun setup when
a runtime or dependency lock changes. Keep the host's publication rules
with the host.

When upgrading from the single-engine layout, insert `3d` before each
former command, including `doctor`, `session`, `view` and `scene`. Direct
Blender calls use [engines/3d/scripts/blender.ps1](engines/3d/scripts/blender.ps1).
Select any existing installation again using `3d setup -BlenderPath`.
The new defaults use `Build/3d/` and `%TEMP%/AgentArt/3d/Sessions`.
Existing files stay in place. Open prior sessions by their explicit path
or list the previous root with `3d session list -Root`.
