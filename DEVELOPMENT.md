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
$aa = (Resolve-Path -LiteralPath ./Tools/agent-art/scripts/agent-art.ps1 -ErrorAction Stop).Path
```

| Host task | Setup | Check |
| --- | --- | --- |
| Draw PNGs | `& $aa 2d setup` | `& $aa 2d doctor -Json` |
| Build models | `& $aa 3d setup` | `& $aa 3d doctor -Json` |

Check the exit code, `ok` and `engine`. Each doctor response locates the
selected API and examples under `agentart.engine_root`. To run the README
commands verbatim, change to `./Tools/agent-art` first. From a host script,
resolve the checkout, inputs and outputs relative to the script's location.

### Direct host agents to the embedded skill

Add a short pointer to the host's `AGENTS.md`. Adapt both paths if the
checkout lives elsewhere. For example, a host using `Tools/agent-art` can use
the following instructions.

```markdown
For 2D drawings, 3D models or scene review, read
`Tools/agent-art/.agents/skills/agent-art/SKILL.md` and use
`Tools/agent-art/scripts/agent-art.ps1` from the same checkout.
If these files are missing, initialize the submodule pinned by this project.
For changes to project assets, edit the inputs our build reads and
verify the regenerated output. Keep experiments separate from published assets.
```

Point to the project's art guidance, source directories, scratch location,
build targets and publication rules alongside this pointer. The
[host workflow](.agents/skills/agent-art/references/projects.md) explains
how to use them. Check the [embedded workflow](TESTING.md#check-the-embedded-skill)
with an asset the host actually builds.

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
