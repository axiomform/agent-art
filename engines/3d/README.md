# 3D modeling with agent-art

Build editable 3D models from Python recipes, assemble them into scenes
and review the result in a local browser. Blender checks the geometry,
renders previews and exports GLB files. A [creative session](docs/guides/SESSIONS.md)
keeps the source and images for each revision so you can compare alternatives
and pick up the work later.

## Try the lantern

Use PowerShell 7 from the [agent-art checkout root](../../README.md). In
a [host project](../../DEVELOPMENT.md#embed-agent-art-in-a-project), change
to the embedded copy first with `Set-Location ./Tools/agent-art`.
[Setup](DEVELOPMENT.md#set-up-a-checkout) prepares Blender 4.5.18 LTS on
Windows x64. Only run recipes you trust. Blender executes their Python code.

```powershell
./scripts/agent-art.ps1 3d setup
./scripts/agent-art.ps1 3d doctor
./scripts/agent-art.ps1 3d preview engines/3d/examples/arcane_lantern.py -Glb -OutputDirectory Build/3d/Lantern
./scripts/agent-art.ps1 3d view Build/3d/Lantern
```

Open the printed URL to rotate the [lantern](examples/arcane_lantern.py).
Find the four-view sheet in `Build/3d/Lantern/Preview.png`, the model in
`Model.glb` and diagnostics in `Report.json`. Try [another model](docs/guides/CLI.md#try-the-modelling-examples)
or [compare two light colors](docs/guides/SESSIONS.md#make-a-lantern-with-two-light-colors).

## Assemble a dining room

The [dining scene](examples/dining/dining.scene.json) places four instances
of one chair model and attaches a lamp to the tabletop.

```powershell
./engines/3d/examples/dining/build.ps1
./scripts/agent-art.ps1 3d view ./Build/3d/Dining/dining.scene.json
```

Open the printed URL. Double-click a chair to focus, then press **F** to
fit the room again. Try [**相机**](docs/guides/SCENES.md#review-a-scene-from-named-cameras)
for the lamp close-up or plan view, and [**测量**](docs/guides/SCENES.md#measure-a-scene)
to check a gap. Use **编辑** to move just one chair.

The browser keeps edits in the tab. [Export the layout patch](docs/guides/SCENES.md#edit-a-layout)
before closing it. The build replaces `Build/3d/Dining/dining.scene.json`
each time. Transfer lasting changes to the [source layout](examples/dining/dining.scene.json)
and rebuild. For a before-and-after review, [capture the original cameras](docs/guides/REVIEW.md#capture-a-scene)
before editing the file.

## Find your next task

| I want to… | Start here |
| --- | --- |
| Write a recipe, inspect a mesh or choose an export | [Python API](API.md) · [CLI examples](docs/guides/CLI.md) |
| Continue a model, arrange a scene or compare images | [Task guides](docs/guides/README.md) |
| Understand the design and how edits survive | [Design index](docs/design/README.md) · [Walkthroughs](docs/design/FLOWS.md) |
| Prepare or update the embedded copy | [Setup](DEVELOPMENT.md#set-up-a-checkout) · [Updates](../../DEVELOPMENT.md#update-the-embedded-copy) |
| Change the tool and check my work | [Project guidance](AGENTS.md) · [Architecture](ARCHITECTURE.md) · [Testing](TESTING.md) |
