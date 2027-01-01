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

[Setup](scripts/setup.ps1) downloads the binary wheel specified by
[requirements.lock](requirements.lock) on first use. It verifies the
hash and installs from the checkout's `Build/2d/Cache/` under a key
derived from the lock file. Repeat setup after a dependency change.
An unchanged cached wheel also works offline. Keep the virtual
environment and cache out of source control.

Doctor checks the installed Pillow version and runs a small drawing and
PNG encoding probe. On success, check `ok`, `engine`, `python.path`,
`python.version` and `pillow`. Use `agentart.engine_root` to find the
[API](API.md). See the [example](README.md) and [tests](TESTING.md)
to verify a change.
