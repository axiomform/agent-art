# Set up the 2D engine

Use Windows x64, PowerShell 7 and a 64-bit CPython 3.13 installation
with `venv`. In the agent-art checkout root, run the following commands.

```powershell
./scripts/agent-art.ps1 2d setup
./scripts/agent-art.ps1 2d doctor -Json
```

Setup uses `python` by default. To select a particular interpreter, pass
`-PythonPath 'C:/Python313/python.exe'` to setup. The virtual environment
in `Build/2d/venv/` uses that base interpreter. Keep it installed. Commands
select this environment by absolute path and require no activation.

## Dependency cache

[requirements.lock](requirements.lock) pins binary wheels for Skia
(`skia-python`), NumPy, pybind11 and Pillow. Rerun [setup](scripts/setup.ps1)
whenever this lock file changes. Rendering runs on the CPU.

Setup checks each cached wheel against its locked version and SHA-256
hash, downloads missing or damaged wheels and installs from the cache.
The lock file's SHA-256 hash names the directory under `Build/2d/Cache/`.
For offline installation, copy that complete directory from a checkout
with the same lock file, then run setup as usual. Keep the virtual
environment and cache out of source control.

## Check the installation

Doctor verifies installed versions against the lock, renders a sample
with Skia and checks alpha conversion and PNG encoding. Check the exit
status, `ok` and `engine` before using the JSON result.

- `python.path` and `python.version` identify the active interpreter.
- `dependencies` lists installed versions. The top-level `pillow` field
  also reports the Pillow version.
- `renderer` identifies the backend, device, samples per axis and
  internal pixel format.

Use `agentart.engine_root` to find the [API](API.md). See the
[example](README.md) and [tests](TESTING.md) to verify a change.
