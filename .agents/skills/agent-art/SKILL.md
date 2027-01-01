---
name: agent-art
description: Create, render, revise or compare procedural 3D assets and scenes with agent-art. Use for editable low-poly models, Python recipes, GLB previews, resuming creative sessions, map blockouts, multi-model layouts, spatial measurements and fixed-camera reviews (三维建模、模型预览、继续修改作品、场景组装、地图白盒、布局调整、空间测量、场景对比).
---

# agent-art

Use PowerShell 7. Set `$aa` to the CLI in the same embedded checkout as
this skill. For example, from a host root with agent-art in `Tools/agent-art`,
run `$aa = (Resolve-Path -LiteralPath './Tools/agent-art/scripts/agent-art.ps1').Path`.
From the agent-art root, use `$aa = './scripts/agent-art.ps1'`.

If the embedded copy is missing, [check the project setup](references/troubleshooting.md).
See [project conventions and task guides](references/workflow.md) for
recipes, scale, output locations and documentation in this checkout.
Only run trusted recipes. Blender executes their Python code.

## Choose the workflow

- **One asset** — use the [asset workflow](#create-or-revise-an-asset)
  for parts that belong together, even if repeated within the mesh.
- **Multiple placements** — use a [scene](#create-or-revise-a-scene) for
  independently placed or reusable objects. Edit a node to move one chair,
  the shared model to reshape every chair, or a separate asset for one variant.
- **Preview or review only** — go directly to [interactive preview](#interactive-preview)
  for a GLB, successful GLB build, session or `*.scene.json`. For measurements,
  images or comparisons go to [review](#inspect-and-review). Reviewing existing
  artifacts needs no new session, rebuild, Blender or doctor run.

## Create or revise an asset

For a new build environment run `$envInfo = & $aa doctor -Json | ConvertFrom-Json`.
Check `ok` and use `agentart.repository` to find this engine's `API.md`
and `docs/guides/SESSIONS.md`. See [troubleshooting](references/troubleshooting.md)
on failure.

For an existing design, [resume from disk](references/sessions.md). Keep its
working session `$s` across turns. For a new design give it a brief and
prefer a persistent `-Root` for ongoing work. This example uses temporary storage.

```powershell
$new = & $aa session new Lantern -Brief 'Handheld, with a visible crystal' -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$new.ok) { throw $new.error }
$s = $new.session_path
```

1. Edit the working `model.py` and `Brief.md` at the returned `source` and
   `brief` paths. Record decisions needed to continue later. See
   [geometry](references/geometry.md) for frames, solids, profiles and paths
   and [materials](references/materials.md) for swatches, UVs and emission.
2. Run `$b = & $aa session build $s -Message 'First silhouette' -Json | ConvertFrom-Json`
   with a message describing the change. Check `$LASTEXITCODE` and `$b.ok`
   before using `$b.artifacts.report` or `$b.artifacts.preview`. Read diagnostics
   on failure. If `dirty`, check what changed after the draft was frozen.
   Never edit committed snapshots.
3. [Review the render](references/visual-review.md). For a standalone asset,
   open the [live preview](#interactive-preview) on the first successful build.
   For a scene asset, check it in the assembled scene.

## Create or revise a scene

Use [scene authoring](references/scenes.md) to locate the editable source,
assemble instances, manage live or pinned assets and preserve viewer edits.
Reuse existing assets where possible. Validate the first working layout
and open or reuse its [live preview](#interactive-preview). For a complex
scene, check the blockout at the intended scale and from key viewpoints
before detailing it. Recheck those views after replacing assets. Offer
the blockout and finished scene for review as appropriate. Pause for
feedback when requested.

## Inspect and review

- For one model, [inspect the actual images](references/visual-review.md)
  and use `session compare` for two revisions of that session.
- For a layout, use [scene review](references/scene-review.md) to verify the
  loaded scene, measure clearances, inspect named cameras or compare two
  capture directories. If a before/after review is needed, capture the baseline
  **before editing**. Existing capture sets can be compared offline.

## Interactive preview

Use the whole scene as the main tab when working on a layout. Set `$target`
to its `*.scene.json` path, the working `$s` for a model, or a supplied GLB
or successful GLB output directory. For a fixed model snapshot use
`view $s -Revision $chosen`. For a scene camera use `view $scene -Camera $id`.

```powershell
$viewer = & $aa view $target -Json | ConvertFrom-Json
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

- **Model** — [save the selected revision](references/sessions.md) for delivery,
  especially from temporary storage. Share the GLB, editable recipe, image,
  viewer link and original working session path. A saved copy starts at R1.
- **Scene** — share the editable layout or generator, the runnable scene with
  its relative assets, version choices, live link and useful review images.
  A layout references separate assets. It does not export a merged GLB.
- **Review only** — return the requested views, measurements or report,
  what you observed and what remains unverified. Preserve the source.

Mention relevant warnings, dependencies and static bind-pose limits.
Publish to a host project only when requested.
