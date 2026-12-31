# agent-art

Build editable 3D models from Python recipes, assemble them into scenes
and review the result in a local browser. Blender checks the geometry,
renders previews and exports GLB files. A [creative session](docs/guides/SESSIONS.md)
keeps the source and images for each revision so you can compare alternatives
and pick up the work later.

## Try the lantern

Use PowerShell 7 on Windows x64. [Setup](DEVELOPMENT.md#set-up-a-checkout)
prepares Blender 4.5.18 LTS, installs the `agent-art` command and links the
[`$agent-art` Codex skill](.agents/skills/agent-art/SKILL.md). For a
checkout-only installation, use `./scripts/setup.ps1 -Local` and replace
`agent-art` with `./scripts/agent-art.ps1` in the commands below.

Only run recipes you trust. Blender executes their Python code.

```powershell
git clone https://github.com/axiomform/agent-art.git
Set-Location agent-art
./scripts/setup.ps1
agent-art doctor
agent-art preview examples/arcane_lantern.py -Glb -OutputDirectory Build/Lantern
agent-art view Build/Lantern
```

Open the printed URL to rotate the [lantern](examples/arcane_lantern.py).
Find the four-view sheet in `Build/Lantern/Preview.png`, the model in
`Model.glb` and diagnostics in `Report.json`. Try [another model](docs/guides/CLI.md#try-the-modelling-examples)
or [compare two light colors](docs/guides/SESSIONS.md#make-a-lantern-with-two-light-colors).

## Assemble a dining room

The [dining scene](examples/dining/dining.scene.json) places four instances
of one chair model and attaches a lamp to the tabletop.

```powershell
./examples/dining/build.ps1
./scripts/agent-art.ps1 view ./Build/Dining/dining.scene.json
```

Open the printed URL. Double-click a chair to focus, then press **F** to
fit the room again. Try [**相机**](docs/guides/SCENES.md#review-a-scene-from-named-cameras)
for the lamp close-up or plan view, and [**测量**](docs/guides/SCENES.md#measure-a-scene)
to check a gap. Use **编辑** to move just one chair.

The browser keeps edits in the tab. [Export the layout patch](docs/guides/SCENES.md#edit-a-layout)
before closing it. The build replaces `Build/Dining/dining.scene.json`
each time. Transfer lasting changes to the [source layout](examples/dining/dining.scene.json)
and rebuild. For a before-and-after review, [capture the original cameras](docs/guides/REVIEW.md#capture-a-scene)
before editing the file.

## Find your next task

| I want to… | Start here |
| --- | --- |
| Write a recipe, inspect a mesh or choose an export | [Python API](API.md) · [CLI examples](docs/guides/CLI.md) |
| Continue a model, arrange a scene or compare images | [Task guides](docs/guides/README.md) |
| Understand the design and how edits survive | [Design index](docs/design/README.md) · [Walkthroughs](docs/design/FLOWS.md) |
| Install locally or update a checkout | [Setup](DEVELOPMENT.md) · [Updates](DEVELOPMENT.md#update-an-existing-installation) |
| Change the tool and check my work | [Project guidance](AGENTS.md) · [Architecture](ARCHITECTURE.md) · [Testing](TESTING.md) |
