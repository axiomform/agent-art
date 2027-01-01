# 3D engine development

Use PowerShell 7. For modeling and scene tasks, see the
[task guides](docs/guides/README.md). For changes to
the tool, start with the [architecture](ARCHITECTURE.md) and choose the
[checks for your change](TESTING.md).

## Set up a checkout

Run these commands from the **agent-art checkout root**. If the project
[embeds agent-art](../../DEVELOPMENT.md#embed-agent-art-in-a-project),
change to the pinned checkout first. After an
[update](../../DEVELOPMENT.md#update-the-embedded-copy), rerun setup if
the required Blender version changed and check a host build.

Use a trusted checkout. The [setup script](scripts/setup.ps1) verifies
Blender by building a small model. On Windows x64 it can install Blender
4.5.18 LTS under `Build/3d/Tools/Blender/`. The [launcher](scripts/blender.ps1)
checks the downloaded archive against the pinned
[SHA-256](https://download.blender.org/release/Blender4.5/blender-4.5.18.sha256).
The engine uses Blender's bundled Python and NumPy.

This setup is enough for the standalone modeling examples and
the [default test suite](TESTING.md#default-suite). [Browser capture](TESTING.md#browser-and-capture),
[Node tests](viewer/DEVELOPMENT.md) and [host integration](TESTING.md#optional-host-project)
have additional requirements.

```powershell
./scripts/agent-art.ps1 3d setup
./scripts/agent-art.ps1 3d doctor -Json
```

### Select Blender

To reuse a compatible executable, add `-BlenderPath` to setup. For example,
adjust this path to match the installation.

```powershell
./scripts/agent-art.ps1 3d setup -BlenderPath 'D:/Tools/Blender/blender.exe'
```

Setup saves the validated absolute path in this checkout's ignored
`Build/3d/BlenderPath.txt`. Rerun setup with the new path if the executable
moves. Remove this file to return to the checkout default. For an individual
build or probe, `-BlenderPath` overrides the saved path for that invocation.

Hosts can pass `-InstallDirectory` to [blender.ps1](scripts/blender.ps1)
to select a shared tool directory. Add `-Install` to populate it on
Windows x64. The [runtime selector](scripts/runtime.ps1) checks an explicit
executable first, then the supplied tools directory, checkout configuration
and finally the checkout default.

### Check the environment

Run `./scripts/agent-art.ps1 3d doctor` for a summary or add `-Json` for a
machine-readable result.

[Doctor](scripts/doctor.ps1) checks the pinned executable, builds the session
template at 128 pixels per view and verifies the stored snapshot in a
disposable workspace. It never downloads tools. Check `ok`, `blender`
and `capabilities`. Use `agentart.repository`, `agentart.entry` and
`agentart.skill` to identify the checkout, its CLI and the creative skill.
Find the 3D Python API and guides under `agentart.engine_root`.
On failure the exit code is nonzero and `code` and `error` describe the failure.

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
$output = [IO.Directory]::CreateDirectory("$PWD/Build/3d/Models").FullName
./engines/3d/scripts/blender.ps1 -Script engines/3d/tests/build.py -ScriptArgs $output
```

## Work on the viewer

The shipped viewer opens existing exports in a WebGL 2 browser without a
local Node.js installation. See [viewer development](viewer/DEVELOPMENT.md)
for source changes and rebuilding the bundle. The optional
[CLI capture workflow](docs/guides/REVIEW.md#capture-a-scene) has separate
Node.js and browser requirements.

## Verify the engine

After setup, run `./scripts/verify.ps1 -Engine 3d` from this checkout for the
default suite. See [test scenarios](TESTING.md) for focused checks, expected
results and optional integrations.
