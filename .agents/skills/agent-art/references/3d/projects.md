# Projects and one-off recipes

Use the project's embedded CLI and follow its Blender setup instructions.
Respect the project's scratch and publication locations. Keep experiments
and comparison reports separate from approved references.

## Locate the matching documentation

Resolve these paths under the embedded agent-art root. For
`& $aa 3d doctor -Json`, check that `agentart.repository`, `agentart.entry`
and `agentart.skill` identify that checkout. The `agentart.engine_root`
field points to its `engines/3d` directory. For review alone, use the
embedded files without running a build probe.

| Decision | Checkout document |
| --- | --- |
| Set up or update the embedded copy | `DEVELOPMENT.md` |
| Prepare Blender | `engines/3d/DEVELOPMENT.md` |
| Choose Python operations or interpret a build report | `engines/3d/API.md` |
| Choose a one-off command or resume work | `engines/3d/docs/guides/CLI.md` or `engines/3d/docs/guides/SESSIONS.md` |
| Assemble a layout or use the browser | `engines/3d/docs/guides/SCENES.md` or `engines/3d/docs/guides/VIEWER.md` |
| Deliver or compare camera images | `engines/3d/docs/guides/REVIEW.md` |
| Check exact camera, scene or patch fields | `engines/3d/scripts/viewer/PROTOCOL.md` |

## Working in a project scene

Read the relevant design and art guidance for units, axes, scale, camera
parameters, palette and acceptance criteria. Use those constraints for
[scene assembly](scenes.md) and [review](scene-review.md). Record assumptions
where a missing value affects a measurement or composition.

Trace a generated layout back to its recipe, data or maintained template.
Keep reusable decisions there. Stage the runnable scene and its referenced
assets together in the project's output area. Retain the mapping back to
source so the next build reproduces the edit. Follow the project's review
process before promoting trial images or publishing assets.

## Running a recipe

For a single review, choose an isolated output directory. The loader calls a
zero-argument function returning `agentart.model.Model`. It defaults to `build`
and executes module-level Python. Keep publication behind a main guard. Use
an adapter recipe for a function that needs project data. For example, set
`$recipe` to a trusted Python file with a `chair` entry point.

```powershell
& $aa 3d preview $recipe -Entry chair -ImportRoot $art -OutputDirectory $scratch -Glb
if ($LASTEXITCODE) { throw 'Check the preview diagnostics' }
$report = Get-Content -LiteralPath (Join-Path $scratch 'Report.json') -Raw | ConvertFrom-Json
```

`$art` is the absolute Python import root containing the project's modules,
such as `assets` and `styles`. Use `inspect` in place of `preview` for geometry
alone, or `export -Format glb` for a standalone GLB. Omit `-Glb` in either case.
These commands write JSON to the report file. Resolve only relative names from
its current `artifacts` under the chosen directory. Previous outputs can remain.

For a standalone model, include `-Glb` with `preview`, then run
`& $aa 3d view $scratch -Json` after success and [open the interactive preview](workflows.md#interactive-preview).
For an asset in a scene, inspect it in the shared scene tab. An inspection
alone has no model to display.

For repeated edits or live comparisons, copy the recipe into one session.
Use the working source and `session build` for each revision.

```powershell
$new = & $aa 3d session new Chair -Recipe $recipe -Entry chair -ImportRoot $art -Root $scratch -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$new.ok) { throw $new.error }
$s = $new.session_path
```

Keep project palette, scale and mount decisions in the draft. The engine, frozen
draft directory and import root are searched in that order. Sibling draft modules
are not snapshotted. A saved host-dependent session keeps the outputs and version
metadata. To rebuild, bind the trusted project again with
`& $aa 3d session build $s -ImportRoot $art -Json`. Check for version drift.
Use the project's publication workflow only when requested. Standalone renders
do not certify runtime lighting, equipped poses or engine imports.
