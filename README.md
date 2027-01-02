# agent-art

Create editable artwork from local Python recipes. Choose [2D](engines/2d/README.md)
for transparent drawings or [3D](engines/3d/README.md) for models, scenes
and interactive review. Each engine can be installed and run on its own.

Run these examples from the agent-art root in PowerShell 7. Each recipe
can execute Python with local file access. Only use trusted inputs.

## Draw a crystal

[2D setup](engines/2d/DEVELOPMENT.md) uses CPython 3.13 on Windows x64.

```powershell
./scripts/agent-art.ps1 2d setup
./scripts/agent-art.ps1 2d preview engines/2d/examples/crystal.py -Size 256
```

Open `Build/2d/Preview/crystal/Preview.png` to see the drawing on blue.
Use `Drawing.png` for the transparent image. Edit the
[recipe](engines/2d/examples/crystal.py) and try a smaller size in a fresh directory.
Explore [strokes and Bézier paths](engines/2d/README.md#try-curves-and-cutouts),
[gradients and local coordinates](engines/2d/README.md#place-a-motif-or-light-a-surface)
or [masks and layered effects](engines/2d/README.md#combine-parts-in-a-shield).

## Build a lantern

[3D setup](engines/3d/DEVELOPMENT.md) prepares Blender 4.5.18 LTS.

```powershell
./scripts/agent-art.ps1 3d setup
./scripts/agent-art.ps1 3d preview engines/3d/examples/arcane_lantern.py -Glb -OutputDirectory Build/3d/Lantern
./scripts/agent-art.ps1 3d view Build/3d/Lantern
```

Open the printed URL to inspect `Model.glb`. For a longer project, try
[model revisions](engines/3d/docs/guides/SESSIONS.md) or
[assemble a room](engines/3d/README.md#assemble-a-dining-room).

## Work with the tools

| Task | Start here |
| --- | --- |
| Use agent-art from a host project | [Embed the checkout](DEVELOPMENT.md#embed-agent-art-in-a-project) and [direct host agents](DEVELOPMENT.md#direct-host-agents-to-the-embedded-skill) to its [creative skill](.agents/skills/agent-art/SKILL.md) |
| Write a recipe | [2D API](engines/2d/API.md) or [3D API](engines/3d/API.md) |
| Change an engine or the dispatcher | [Project guidance](AGENTS.md), [architecture](ARCHITECTURE.md) and [verification](TESTING.md) |
