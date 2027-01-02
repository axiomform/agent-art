# Create and review 3D models and scenes

Use the [skill's CLI path](../../SKILL.md) as `$aa` in PowerShell 7.
Run 3D commands with `& $aa 3d` followed by the command and arguments.

For a host project, [identify the maintained inputs](../projects.md)
before editing. See [3D project recipes and guides](projects.md) for
host imports and documentation in this checkout. Blender executes the
recipe's Python code. Only run trusted recipes and imports.

## Choose the workflow

- **One asset** — use the [asset workflow](#create-or-revise-an-asset)
  for parts that belong together, even if repeated within the mesh. To
  preview a Python recipe once, use a [one-off build](projects.md#running-a-recipe).
- **Multiple placements** — use a [scene](#create-or-revise-a-scene) for
  independently placed or reusable objects. Edit a node to move one chair,
  the shared model to reshape every chair, or a separate asset for one variant.
- **Existing output** — go directly to [interactive preview](#interactive-preview)
  for a GLB, successful GLB build, session or `*.scene.json`. For measurements,
  images or comparisons go to [review](#inspect-and-review). Reviewing existing
  artifacts needs no new session, rebuild, Blender or doctor run.

## Create or revise an asset

For a new build environment, check the [selected checkout](../projects.md#use-the-pinned-checkout)
with `& $aa 3d doctor -Json`. See [troubleshooting](troubleshooting.md) on failure.

- For a **project asset**, [edit and rebuild the maintained recipe](projects.md#revise-a-project-model).
  A one-off preview or export needs no session.
- For a **trial variant**, [start a session from the recipe](projects.md#try-a-variant)
  and use the session steps below. Keep the host version intact during exploration.
- For an **existing session**, [resume from disk](sessions.md) and keep its
  working path `$s` across turns.
- For a **new independent model**, start a session with a brief. Prefer a
  persistent `-Root` for ongoing work. This example uses temporary storage.

```powershell
$new = & $aa 3d session new Lantern -Brief 'Handheld, with a visible crystal' -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$new.ok) { throw $new.error }
$s = $new.session_path
```

### Work in a session

1. Edit the working `model.py` and `Brief.md` at the returned `source` and
   `brief` paths. Record decisions needed to continue later. See
   [geometry](geometry.md) for frames, solids, profiles and paths
   and [materials](materials.md) for swatches, UVs and emission.
2. Run `$b = & $aa 3d session build $s -Message 'First silhouette' -Json | ConvertFrom-Json`
   with a message describing the change. Check `$LASTEXITCODE` and `$b.ok`
   before using `$b.artifacts.report` or `$b.artifacts.preview`. Read diagnostics
   on failure. If `dirty`, check what changed after the draft was frozen.
   Never edit committed snapshots.
3. [Review the render](visual-review.md). For a standalone asset,
   open the [live preview](#interactive-preview) on the first successful build.
   For a scene asset, check it in the assembled scene.

## Create or revise a scene

Use [scene authoring](scenes.md) to locate the editable source,
assemble instances, manage live or pinned assets and preserve viewer edits.
Reuse existing assets where possible. Validate the first working layout
and open or reuse its [live preview](#interactive-preview). For a complex
scene, check the blockout at the intended scale and from key viewpoints
before detailing it. Recheck those views after replacing assets. Offer
the blockout and finished scene for review as appropriate. Pause for
feedback when requested.

## Inspect and review

- For one model, [inspect the actual images](visual-review.md)
  and use `session compare` for two revisions of that session.
- For a layout, use [scene review](scene-review.md) to verify the
  loaded scene, measure clearances, inspect named cameras or compare two
  capture directories. If a before/after review is needed, capture the baseline
  **before editing**. Existing capture sets can be compared offline.

## Interactive preview

Use the whole scene as the main tab when working on a layout. Set `$target`
to its `*.scene.json` path, the working `$s` for a model, or a supplied GLB
or successful GLB output directory. For a fixed model snapshot use
`view $s -Revision $chosen`. For a scene camera use `view $scene -Camera $id`.

```powershell
$viewer = & $aa 3d view $target -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$viewer.ok) { throw $viewer.error }
$viewer.url
```

1. Reuse the existing Codex in-app browser tab handle or look up the exact
   URL including its trailing slash. Scene links with different `#camera=`
   fragments share a listener. Switch requested views via **相机** in that tab.
   Open a missing tab with `await cua.createBrowserTab("iab", url, { visible: true })`.
2. Keep the user's camera and edits intact. **Do not reload on edits.**
   Live scene and session tabs poll for changes. Standalone GLB, build
   directory and fixed revision links are static. Check the final update.
   With **实时** active, a model follows `current` even after a restore. Wait
   for its R number. Respect history selections marked by **跟随**. For a
   model comparison use **对比**, A and B, then **对比详情**. Never restore
   a draft to change the preview.
3. Leave the review tab open with `await tab.markDeliverable()`. Rerun `view`
   for expired links and reuse the known tab after protecting unsaved edits.
   Skip interactive tabs for tests, failures and files-only requests. If the
   user rules out all browsers, also skip headless `scene capture`.
   If the preview fails, explain why and share any working local link and
   valid artifacts. Never upload a model for preview.

## Deliver and continue

- **Project model** — identify the maintained inputs, rebuild command and
  verified output. Include the GLB and preview when requested.
- **Session model** — [save the selected revision](sessions.md) for delivery,
  especially from temporary storage. Share the GLB, editable recipe, image,
  viewer link and original working session path. A saved copy starts at R1.
- **Scene** — share the editable layout or generator, the runnable scene with
  its relative assets, version choices, live link and useful review images.
  A layout references separate assets. It does not export a merged GLB.
- **Review only** — return the requested views, measurements or report,
  what you observed and what remains unverified. Preserve the source.

Mention relevant warnings, dependencies and static bind-pose limits.
Publish to a host project only when requested.
