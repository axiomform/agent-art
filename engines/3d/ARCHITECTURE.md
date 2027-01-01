# 3D engine architecture

The [checkout CLI](../../scripts/agent-art.ps1) forwards commands after
`3d` to the [3D CLI](scripts/cli.ps1). This engine owns Blender setup,
the Python package in `engines/3d/src/`, sessions, the viewer and the
default build outputs under `Build/3d/`.

Blender builds one model at a time. The browser displays finished models
and layouts. Files carry the work between processes. A recipe can finish
before anyone opens the viewer, and a scene can reuse a GLB without
its recipe.

## State ownership

The host project pins [one copy of agent-art](../../DEVELOPMENT.md#embed-agent-art-in-a-project).
Its CLI, Python package, viewer and creative skill travel together. The
[setup script](scripts/setup.ps1) selects Blender for that checkout and
leaves user command and skill discovery unchanged.

| State | Owner | How other components use it |
| --- | --- | --- |
| Recipe, brief and host imports | The author or host project | The [engine](src/agentart/ARCHITECTURE.md) executes trusted Python. A session copies its two working files for each attempt. |
| Construction mesh and textures | The recipe's Python process | Inspection, rendering and export borrow or consume the mesh according to the [Python API](API.md). |
| Committed revisions and current selection | [Session workspace](scripts/sessions/ARCHITECTURE.md) | The viewer and comparison commands read verified snapshots by number. |
| Layout, placements and named views | The authored scene or its generator | The [scene resolver](scripts/viewer/ARCHITECTURE.md) maps asset references to immutable GLB resources. |
| Camera, selection and local edits | [Browser tab](viewer/ARCHITECTURE.md) | Interactive captures see the draft. A downloaded patch can be applied explicitly to its source. |
| Review images and measurements of change | [Capture and comparison commands](scripts/viewer/PROTOCOL.md#capture-manifest) | Each run writes a separate directory so an earlier review can serve as a baseline. |

## From recipe to published model

1. The [launcher](scripts/blender.ps1) checks the pinned executable.
   [Bootstrap](scripts/run.py) starts the script in an empty Blender scene
   with `engines/3d/src` first on the Python import path. Running
   a recipe gives its code local file access.
2. [Recipe commands](scripts/cli.py) construct the model once. Inspection
   produces diagnostics, export adds a GLB and preview renders a sheet and
   four views with an optional GLB. Consumers check the result and the
   current report's artifact names before reading files in a reused directory.
3. A [session build](scripts/sessions/ARCHITECTURE.md#publication) wraps the
   combined preview and GLB command. The workspace publishes the revision
   only after verification. During a build or after a failure, readers can
   still use the previous committed model.

## From published files to a review

`view` starts or finds a local [viewer service](scripts/viewer/ARCHITECTURE.md).
It serves either a fixed model or a live session or scene. The browser
loads a complete replacement before switching what it displays. The
[viewer contract](scripts/viewer/PROTOCOL.md) defines the boundary between
authored files, HTTP resources and exported edits.

The [dining example](examples/dining/build.ps1) illustrates a second
boundary. Its build copies the layout beside the exported models. A patch
applied to that copy affects the live view until the next build. To keep
the edit, change the [source layout](examples/dining/dining.scene.json).

`scene capture` resolves the on-disk layout once and runs the browser
renderer through Node.js in a private headless page. `scene compare`
works offline from two capture directories. Both paths can run independently
of an open tab, a Blender installation or the original model recipes.

See [setup](DEVELOPMENT.md), [verification](TESTING.md) and the
[design index](docs/design/README.md) for the surrounding workflows.
