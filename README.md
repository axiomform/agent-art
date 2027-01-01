# agent-art

Build editable 3D models from Python recipes, assemble them into scenes
and review the result in a local browser. Blender checks the geometry,
renders previews and exports GLB files. A [creative session](docs/guides/SESSIONS.md)
keeps the source and images for each revision so you can compare alternatives
and pick up the work later.

## Embed agent-art in a project

Use the [CLI](scripts/agent-art.ps1) and [Codex skill](.agents/skills/agent-art/SKILL.md)
from the same embedded copy of agent-art. To add it as a Git submodule,
run this once from the host project's root in PowerShell 7.

```powershell
git submodule add https://github.com/axiomform/agent-art.git Tools/agent-art
```

Follow the [host setup instructions](DEVELOPMENT.md#embed-agent-art-in-a-project)
to record the revision, initialize an existing submodule and point the
project's agents to its skill. Setup leaves the user's PATH and Codex
skills untouched.

## Try the lantern

Run the examples from the agent-art directory. From the host root above,
run `Set-Location ./Tools/agent-art` first.
[Setup](DEVELOPMENT.md#set-up-a-checkout) prepares Blender 4.5.18 LTS on
Windows x64. Only run recipes you trust. Blender executes their Python code.

```powershell
./scripts/setup.ps1
./scripts/agent-art.ps1 doctor
./scripts/agent-art.ps1 preview examples/arcane_lantern.py -Glb -OutputDirectory Build/Lantern
./scripts/agent-art.ps1 view Build/Lantern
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
| Prepare or update the embedded copy | [Setup](DEVELOPMENT.md#set-up-a-checkout) · [Updates](DEVELOPMENT.md#update-the-embedded-copy) |
| Change the tool and check my work | [Project guidance](AGENTS.md) · [Architecture](ARCHITECTURE.md) · [Testing](TESTING.md) |
