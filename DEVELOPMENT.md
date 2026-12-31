# agent-art development

Run commands in PowerShell 7 from the repository root. For modeling and
scene tasks, see the [task guides](docs/guides/README.md). For changes to
the tool, start with the [architecture](ARCHITECTURE.md) and choose the
[checks for your change](TESTING.md).

## Set up a checkout

Use a trusted checkout. The [setup script](scripts/setup.ps1) verifies
Blender by building a small model. On Windows x64 it can install Blender
4.5.18 LTS under `Build/Tools/Blender/`. The [launcher](scripts/blender.ps1)
checks the downloaded archive against the pinned
[SHA-256](https://download.blender.org/release/Blender4.5/blender-4.5.18.sha256).
The engine uses Blender's bundled Python and NumPy.

Choose one setup mode.

| Use | Command | Effect |
| --- | --- | --- |
| Work on this checkout or pin it in another project | `./scripts/setup.ps1 -Local` | Prepare Blender and keep the user command, skill and PATH unchanged. Invoke `./scripts/agent-art.ps1` here. |
| Use the tool from other directories | `./scripts/setup.ps1` | Install the `agent-art` launcher and link the [creative skill](.agents/skills/agent-art/SKILL.md). |
| Install the launcher only | `./scripts/setup.ps1 -NoSkill` | Leave the user's skill directory alone. |

A checkout-local setup is enough for the standalone modeling examples and
the [default test suite](TESTING.md#default-suite). [Browser capture](TESTING.md#browser-and-capture),
[Node tests](viewer/DEVELOPMENT.md) and [host integration](TESTING.md#optional-host-project)
have additional requirements.

```powershell
./scripts/setup.ps1 -Local
./scripts/agent-art.ps1 doctor -Json
```

### Select Blender

To reuse a compatible executable, add `-BlenderPath` to setup. For example,
adjust this path to match the installation.

```powershell
./scripts/setup.ps1 -Local -BlenderPath 'D:/Tools/Blender/blender.exe'
```

Setup saves the validated absolute path in this checkout's ignored
`Build/BlenderPath.txt`. Rerun setup with the new path if the executable
moves. Remove this file to return to the checkout default. For an individual
build or probe, `-BlenderPath` overrides the saved path for that invocation.

Hosts can pass `-InstallDirectory` to [blender.ps1](scripts/blender.ps1)
to select a shared tool directory. Add `-Install` to populate it on
Windows x64. The [runtime selector](scripts/runtime.ps1) checks an explicit
executable first, then the supplied tools directory, checkout configuration
and finally the checkout default.

### Use the installed command and skill

The launcher at `~/.local/bin/agent-art.ps1` points to this checkout. Keep
the checkout in place. On Windows, setup adds the directory to the user
PATH if needed. Start a fresh terminal after a PATH change. A custom
`-BinDirectory` selects a directory whose PATH entry you manage yourself.

Setup links `$CODEX_HOME/skills/agent-art` (by default
`~/.codex/skills/agent-art`) to the skill in this checkout. The Windows
junction follows checkout updates. In a new Codex conversation, try
“Use $agent-art to build a brass lantern. Review its four views and save
a GLB with the source.”

Setup refuses to replace a conflicting launcher or unrelated skill. To
detach, inspect their targets first. Remove only the generated launcher
and the skill link itself. Never recurse into the junction or remove the
whole bin directory.

### Check the environment

Run `agent-art doctor` for a summary or `agent-art doctor -Json` for a
machine-readable result. Use `./scripts/agent-art.ps1` in place of
`agent-art` for a local setup.

[Doctor](scripts/doctor.ps1) checks the pinned executable, builds the session
template at 128 pixels per view and verifies the stored snapshot in a
disposable workspace. It never downloads tools. Check `ok`, `blender`
and `capabilities`. Use `agentart.repository`, `agentart.entry` and
`agentart.skill` to identify the selected checkout. On failure the exit code
is nonzero and `code` and `error` describe the failure.

## Update an existing installation

For the same checkout, the user launcher and linked skill follow source
changes. Rerun the appropriate setup mode if the runtime changes and use
`doctor` to confirm the selected checkout.

If you previously used the `agentart` command, run `./scripts/setup.ps1`
from the renamed checkout and verify it with `agent-art doctor`. Change
scripted calls to `agent-art` or [the checkout launcher](scripts/agent-art.ps1)
and use `$agent-art` in Codex. Setup leaves old entries alone. Inspect their
targets before retiring the old launcher and skill link.

Keep `agentart` in [Python imports](API.md#build-a-mesh), the doctor JSON
and saved revision metadata. Existing sessions use the same storage paths.

## Run a recipe

For a recipe returning a model, use the [CLI](docs/guides/CLI.md).
To run a Python script that controls its own exports, use the
[Blender launcher](scripts/blender.ps1). Without arguments it resolves the
executable. With `-Script` it runs a trusted entry point in a clean background
process. The [bootstrap](scripts/run.py) puts the engine and script directory
on the Python path and forwards `-ScriptArgs` through `sys.argv`.

This example runs [four export recipes](tests/build.py) using the
[Python API](API.md). Use a fresh directory to keep earlier output.

```powershell
$output = [IO.Directory]::CreateDirectory("$PWD/Build/Models").FullName
./scripts/blender.ps1 -Script tests/build.py -ScriptArgs $output
```

## Work on the viewer

The shipped viewer opens existing exports in a WebGL 2 browser without a
local Node.js installation. See [viewer development](viewer/DEVELOPMENT.md)
for source changes and rebuilding the bundle. The optional
[CLI capture workflow](docs/guides/REVIEW.md#capture-a-scene) has separate
Node.js and browser requirements.

## Verify the engine

After setup, run `pwsh -File scripts/verify.ps1` from this checkout for the
default suite. See [test scenarios](TESTING.md) for focused checks, expected
results and optional integrations.
