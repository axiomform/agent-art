# Model construction and export

The [recipe loader](recipe.py) executes a trusted module, calls its selected
zero-argument entry point and holds one [Model](model.py) until the command
finishes. It puts the engine ahead of the recipe directory and optional
host import root. It restores the Python path, arguments and bytecode
setting on exit. Module-level code runs even when the recipe's main guard
is skipped.

## One construction mesh

Each [drawing frame](geometry.py) maps local input through a
[transform](transforms.py) into one builder's BMesh in metres. Frames
share swatches, skeleton and mount names. Repeating geometry inside a
frame adds to that mesh. Independently placed copies belong in a
[scene](../../scripts/viewer/PROTOCOL.md#nodes-and-transforms).

The mesh holds vertex deformation weights and per-corner texture
coordinates. [Extra shader channels](channels.py) travel with those
corners through seams, reflection and triangulation. A shared position
can consequently produce several render vertices. The model holds the
bottom-up RGBA8 arrays separately, including alternative base colors.
See the [API](../../API.md) for coordinate and channel conventions.

## Inspection and publication

[Inspection](inspection.py) measures the original mesh in recipe axes,
checks weights, UVs and texture maps, and fingerprints the source pixels.
It takes a private copy for Blender's Z-up axes, normal reconstruction
and triangulation. The copy lives only for the inspection context.

[Staging](artifacts.py) pairs a report with that copy and a temporary
directory. [Combined preview](rendering.py) first exports the optional
GLB and then renders the same inspected triangles. Separate temporary
[Blender scenes](scene.py) own their materials, images and objects.
Only the preview adds the studio camera, lights and optional clay shading.

On an inspection error, staging publishes diagnostics and raises before
rendering. A render or export exception unwinds the staging context before
publication. On success, files replace their destinations individually
and the report follows last. Old files can remain. The stronger guarantee
of publishing a whole revision belongs to the
[session index](../../scripts/sessions/ARCHITECTURE.md#publication).

## Export boundaries

| Path | Geometry and rig | Lifetime |
| --- | --- | --- |
| [GLB](glb.py) | Blender's Y-up export reflects recipe Z. Mesh mounts become named children. A rigged model supplies a static bind pose. The exporter checks embedded resources, channel accessors and triangle counts. | The caller retains the construction mesh. Direct `export_glb` returns its report in memory. |
| [FBX](export.py) | Static geometry uses Blender's baked axis conversion. Rigged geometry, bones and attachments use the same right-handed Y-up basis to keep bind matrices aligned. Texture maps are sibling PNGs. | The Python caller supplies an empty scene. Export consumes the construction mesh. |

The [CLI](../../scripts/cli.py) uses the GLB path and lets the loader free
the mesh on exit. Direct Python callers own cleanup for any mesh they
keep. The FBX writer scopes timestamp and ID overrides to one export.
Recheck those Blender internals and the [repeatability tests](../../TESTING.md)
when changing the pinned release.
