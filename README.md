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

## Assemble a dining room

Build the room, table, chair and lamp once. The [scene file](examples/dining/dining.scene.json)
places four instances of the chair and attaches the lamp to the tabletop.

```powershell
./examples/dining/build.ps1
./scripts/agent-art.ps1 view ./Build/Dining/dining.scene.json
```

Keep the tab open and edit `Build/Dining/dining.scene.json` to see the
layout update. The room opens in perspective. Press **P** to switch
projection, double-click a chair to focus and press **F** to see the room
again. Open **场景树** to inspect or isolate individual pieces. In **相机**,
switch between the table, a close-up of the lamp and a floor plan. To
open the same close-up directly, run
`./scripts/agent-art.ps1 view ./Build/Dining/dining.scene.json -Camera lamp`.

Try **编辑** to move a chair, rotate the dining group or adjust the lamp's
scale. **测量** lets you pick surface coordinates, measure a gap or show a
grid in metres. [Export a layout patch](DEVELOPMENT.md#edit-a-layout) to
keep your changes. The preview itself never writes to the project.

Use **当前截图** for a PNG or **全部截图 · ZIP** for all named views. For
repeatable before-and-after reviews, [capture the same cameras from the
CLI](DEVELOPMENT.md#capture-a-scene) before and after editing the layout.

- [Write a scene file](DEVELOPMENT.md#assemble-a-scene)
- [Measure distances and add guides](DEVELOPMENT.md#measure-a-scene)
- [Set up named cameras and a reference frame](DEVELOPMENT.md#review-a-scene-from-named-cameras)
- [Choose another example](DEVELOPMENT.md#try-the-modelling-examples)
- [Write a recipe with the Python API](API.md#build-a-mesh)
- [Inspect, export or preview a recipe](DEVELOPMENT.md#inspect-export-or-preview-a-recipe)
- [Update an existing installation](DEVELOPMENT.md#update-an-existing-installation)
