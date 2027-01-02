# Projects and one-off recipes

Follow the [host workflow](../projects.md). Use the project's Blender
setup instructions when building models.

## Locate the matching documentation

Resolve these paths under the embedded agent-art root (`agentart.repository`).
For review alone, use the files in that checkout without running a build probe.

| Decision | Checkout document |
| --- | --- |
| Set up or update the embedded copy | `DEVELOPMENT.md` |
| Prepare Blender | `engines/3d/DEVELOPMENT.md` |
| Choose Python operations or interpret a build report | `engines/3d/API.md` |
| Choose a one-off command or resume work | `engines/3d/docs/guides/CLI.md` or `engines/3d/docs/guides/SESSIONS.md` |
| Assemble a layout or use the browser | `engines/3d/docs/guides/SCENES.md` or `engines/3d/docs/guides/VIEWER.md` |
| Deliver or compare camera images | `engines/3d/docs/guides/REVIEW.md` |
| Check exact camera, scene or patch fields | `engines/3d/scripts/viewer/PROTOCOL.md` |

## Revise a project model

Find the host build target and follow its entry point and imports. A short
adapter may load the actual builder, palette or dimensions from other files.
Review the last build and edit the input responsible for the requested change.
Check which other assets use it. Keep the project's scale, origin, mount
names and material conventions when changing [geometry](geometry.md) or
[surfaces](materials.md).

Use a [one-off build](#running-a-recipe) for an isolated check. Rebuild
through the host and inspect the regenerated model and affected
[scene instances](scene-review.md). Record assumptions that affect
measurements or composition. Standalone renders cannot verify runtime
lighting, equipped poses or engine imports.

## Running a recipe

For a single build, choose a fresh output directory `$scratch`. The loader calls a
zero-argument function returning `agentart.model.Model`. It defaults to `build`
and executes module-level Python. Keep publication behind a main guard. Use
an adapter recipe for a function that needs project data. For example, set
`$recipe` to a trusted Python file with a `chair` entry point and `$art` to
the absolute import root containing the project's modules. Omit `-ImportRoot`
for a standalone recipe.

```powershell
& $aa 3d preview $recipe -Entry chair -ImportRoot $art -OutputDirectory $scratch -Glb
if ($LASTEXITCODE) { throw 'Check the preview diagnostics' }
$report = Get-Content -LiteralPath (Join-Path $scratch 'Report.json') -Raw | ConvertFrom-Json
```

Use `inspect` in place of `preview` for geometry alone, or `export` with
`-Format glb` for a standalone GLB. Omit `-Glb` in either case. All three
commands write `Report.json`. Check `errors` and `warnings` and use only
the files named by this run's report. Old files can remain on disk.

[Review the rendered views](visual-review.md) after a preview. For a standalone
GLB build, [open the interactive preview](workflows.md#interactive-preview)
with `$target = $scratch`. For an asset in a scene, use the shared scene tab.
An inspection alone has no model to display.

## Try a variant

For comparisons or repeated experiments, copy the recipe into a session
under a separate `$sessionRoot`. Keep the host entry and import root. If
the recipe relies on sibling modules, set `$art` to the original recipe
directory or use an adapter that imports through the host's package root.
Omit `-ImportRoot` for a self-contained recipe.

```powershell
$new = & $aa 3d session new Chair -Recipe $recipe -Entry chair -ImportRoot $art -Root $sessionRoot -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$new.ok) { throw $new.error }
$s = $new.session_path
```

`-Recipe` copies one file into `model.py` once. [Editing the draft](workflows.md#work-in-a-session)
leaves the original recipe unchanged. Imports search the engine, frozen draft
directory and import root in that order. Sibling modules and external data
stay outside the snapshot. Isolate any changes to those inputs too.
For a handoff, record the host-relative import root and dependency versions
in `Brief.md` before building the chosen revision. If the project has local
changes or its version is `unknown`, include the relevant file hashes or
the exact external inputs when available.

If asked to adopt a trial, transfer the chosen changes to the
[maintained inputs](#revise-a-project-model) and verify the host build.
Saving a session alone leaves the host build unchanged.

## Rebuild a saved copy

After [saving a revision](sessions.md), `$s` still names the original
workspace. A project-dependent copy starts with `dependencies.status`
set to `unbound`. Its saved outputs are usable without the host. If resuming
on another machine, obtain `$saved` from a successful `session status` query
on the **copy** and check its `session_path` and `origin`.

To rebuild, check `dependencies.recorded` and the saved brief. Set `$art`
to the matching trusted import root on this machine.

```powershell
$rebuilt = & $aa 3d session build $saved.session_path -ImportRoot $art -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$rebuilt.ok) { throw $rebuilt.error }
$rebuilt.warnings
```

This creates a new revision in the copy and records its local binding.
Compare it with the saved output. On `drift` or `unknown`, check the actual
inputs and report any differences or versions you could not verify.
