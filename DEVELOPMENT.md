# agent-art development

Use PowerShell 7. For modeling and scene tasks, see the
[task guides](docs/guides/README.md). For changes to
the tool, start with the [architecture](ARCHITECTURE.md) and choose the
[checks for your change](TESTING.md).

## Embed agent-art in a project

Keep agent-art inside the host project. Pin the whole directory so the
CLI, engine, viewer and [creative skill](.agents/skills/agent-art/SKILL.md)
always come from the same revision. The examples use a Git submodule at
`Tools/agent-art`. [Add it once](README.md#embed-agent-art-in-a-project)
and commit the submodule reference and `.gitmodules` with the host project.

After cloning a host that already records the submodule, run these commands
from the **host root**.

```powershell
git submodule update --init -- Tools/agent-art
./Tools/agent-art/scripts/setup.ps1
./Tools/agent-art/scripts/agent-art.ps1 doctor -Json
```

In the host's `AGENTS.md`, direct agents to
`Tools/agent-art/.agents/skills/agent-art/SKILL.md` for asset and scene work.
In a script at the host root, use `$PSScriptRoot` to find the embedded CLI
from any working directory. For example, run
`& "$PSScriptRoot/Tools/agent-art/scripts/agent-art.ps1" doctor -Json`.
Setup creates no user command or skill link and leaves PATH unchanged.

## Set up a checkout

Run the remaining examples from the **agent-art root**, such as
`Tools/agent-art` in the host above. Use the same paths when developing
agent-art in its own checkout.

Use a trusted checkout. The [setup script](scripts/setup.ps1) verifies
Blender by building a small model. On Windows x64 it can install Blender
4.5.18 LTS under `Build/Tools/Blender/`. The [launcher](scripts/blender.ps1)
checks the downloaded archive against the pinned
[SHA-256](https://download.blender.org/release/Blender4.5/blender-4.5.18.sha256).
The engine uses Blender's bundled Python and NumPy.

This setup is enough for the standalone modeling examples and
the [default test suite](TESTING.md#default-suite). [Browser capture](TESTING.md#browser-and-capture),
[Node tests](viewer/DEVELOPMENT.md) and [host integration](TESTING.md#optional-host-project)
have additional requirements.

```powershell
./scripts/setup.ps1
./scripts/agent-art.ps1 doctor -Json
```

### Select Blender

To reuse a compatible executable, add `-BlenderPath` to setup. For example,
adjust this path to match the installation.

```powershell
./scripts/setup.ps1 -BlenderPath 'D:/Tools/Blender/blender.exe'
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

### Check the environment

Run `./scripts/agent-art.ps1 doctor` for a summary or add `-Json` for a
machine-readable result.

[Doctor](scripts/doctor.ps1) checks the pinned executable, builds the session
template at 128 pixels per view and verifies the stored snapshot in a
disposable workspace. It never downloads tools. Check `ok`, `blender`
and `capabilities`. Use `agentart.repository`, `agentart.entry` and
`agentart.skill` to identify the selected checkout. On failure the exit code
is nonzero and `code` and `error` describe the failure.

## Update the embedded copy

Select the desired revision in the embedded directory. Check the host's
scripts and skill reference against that revision. Rerun setup if the
required Blender version changed, then [check the environment](#check-the-environment)
and test a host build. Record the tested revision in the host project.
Other checkouts keep their own versions.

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
