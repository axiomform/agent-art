# agent-art

Build a 3D model from a Python recipe, check its geometry and review it in
a local browser. The CLI renders previews and exports GLB files with Blender.
Use [sessions](DEVELOPMENT.md#continue-a-creative-session) to compare revisions
and return to an earlier design.

## Try the lantern

Run these commands in PowerShell 7 on Windows x64. [Setup](DEVELOPMENT.md#set-up-a-checkout)
prepares Blender 4.5.18 LTS and installs the `agent-art` command and
[`$agent-art` Codex skill](.agents/skills/agent-art/SKILL.md).

```powershell
git clone https://github.com/axiomform/agent-art.git
Set-Location agent-art
./scripts/setup.ps1
agent-art doctor
agent-art preview examples/arcane_lantern.py -Glb -OutputDirectory Build/Lantern
agent-art view Build/Lantern
```

Open the printed URL to rotate the [lantern](examples/arcane_lantern.py).
The output directory includes `Preview.png`, `Model.glb` and `Report.json`.
Only run recipes you trust. Blender executes their Python code.

- [Choose another example](DEVELOPMENT.md#try-the-modelling-examples)
- [Write a recipe with the Python API](API.md#build-a-mesh)
- [Inspect, export or preview a recipe](DEVELOPMENT.md#inspect-export-or-preview-a-recipe)
- [Update an existing installation](DEVELOPMENT.md#update-an-existing-installation)
