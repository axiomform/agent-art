---
name: agent-art
description: Create, render, inspect or revise procedural 3D assets with agent-art. Use for editable low-poly props, models and environments, interactive GLB previews, project recipes, and continuing or comparing creative sessions (三维建模、模型预览、继续修改作品).
---

# agent-art

Use PowerShell 7. Respect the project's pinned agent-art script and art conventions
when working there. In an agent-art checkout use its `scripts/agent-art.ps1`.
Elsewhere use the installed `agent-art` command. For a new build environment try
`$aa = 'agent-art'` or set `$aa` to the absolute script path, then run
`$envInfo = & $aa doctor -Json | ConvertFrom-Json`. Check `ok` and
`agentart.repository` to locate this engine's `API.md`. See
[environment and failures](references/troubleshooting.md) if unavailable.
Reading or viewing saved versions needs no Blender or doctor run. For an
existing GLB, scene or preview-only request go straight to [interactive preview](#interactive-preview).

## Choose the work

- For a new piece create one session per design. Put its goal and requested
  constraints in the brief. Prefer a persistent `-Root` for ongoing work.
  For throwaway work omit it and save the chosen version before delivery.
  Respect project scratch locations. Keep unrelated repositories clean.
- For an existing piece, [resume from disk](references/sessions.md) before
  making changes. Keep building the same working session across turns so the
  user's viewer follows it. A title alone need not identify a session.
- For an existing recipe or game style, follow [project workflows](references/workflow.md).
  Only execute trusted Python. A workspace isolates outputs, not code execution.

```powershell
$new = & $aa session new Lantern -Brief 'Handheld, with a visible crystal' -Json | ConvertFrom-Json
if (!$new.ok) { throw $new.error }
$s = $new.session_path
```

## Build, look and deliver

1. Edit the working `model.py` and `Brief.md` at the returned `source` and
   `brief` paths. Record decisions that matter in another conversation.
   Follow [geometry](references/geometry.md) for local frames, solids,
   repeated parts, profiles and paths. See [materials](references/materials.md)
   for swatches, custom UVs, emission and colorways.
2. Run `$b = & $aa session build $s -Message 'First silhouette' -Json | ConvertFrom-Json`.
   Use a message describing the actual change. Check `$LASTEXITCODE` and
   `$b.ok` before opening `$b.artifacts.report` or `$b.artifacts.preview`.
   For failure use the returned diagnostics. Never edit committed snapshots.
3. **Open the actual image.** Use [visual review](references/visual-review.md)
   to decide what to change. Compare useful alternatives at the same framing.
   If a build says `dirty`, check what changed after it froze the draft.
4. **Open or reuse the [live preview](#interactive-preview) in the Codex in-app
   browser** on the first successful model for review. Further builds and
   restores refresh it automatically. Check the final revision before replying.
   Skip browser actions for tests, failures, files-only or no-browser requests.
   [Save the selected revision](references/sessions.md) separately for delivery.
5. Hand back the local viewer link, preview image, self-contained GLB, editable
   recipe and session path for continuing, plus a comparison if helpful.
   Mention relevant warnings, dependencies and any static bind-pose limitation.
   A session save does not publish to a game.

## Interactive preview

For edits use the **working session** `$s` throughout. Keep its path for
continuing. A delivery copy starts a new history at R1. Switch to a saved
copy only when it is the workspace the user wants to edit.

```powershell
$viewer = & $aa view $s -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$viewer.ok) { throw $viewer.error }
$viewer.url
```

1. Reuse the existing tab handle or find the exact URL (including the trailing
   slash) in `await cua.listTabs({ browser: "iab" })`. Repeated `view $s`
   returns the same live URL. **Do not navigate or reload that tab on edits.**
   If the listener expired, navigate the known preview tab for this session
   to the replacement URL. Only create a tab when none exists for this model,
   using `await cua.createBrowserTab("iab", url, { visible: true })`.
2. With **实时** active the model follows `current`, even after a restore.
   Allow a polling interval for the displayed R number to match the build.
   Leave the user's camera intact. If the user is browsing history, the
   **跟随** button identifies the current version. Respect their selection.
   For a requested comparison use **对比**, select A and B, and inspect
   **对比详情**. The selectors only affect the page. Never restore a draft
   to change the preview. Leave the tab open with `await tab.markDeliverable()`.
3. For an explicitly fixed snapshot use `view $s -Revision $chosen`. For a
   one-off successful `preview -Glb` or `export` use the output directory.
   A standalone self-contained GLB also works. These links are static.
   Use a session for iterative recipe work.
4. For a layout of multiple models, follow “Assemble a scene” in the
   checkout's `DEVELOPMENT.md`. Keep the assets under the scene directory
   and run `& $aa view ./room.scene.json -Json`. Reuse the live tab for
   layout edits and session builds. Set an asset's `revision` to pin it.
   Choose `"projection": "perspective"` in `view` for depth, with an optional
   vertical `fov_deg` of 15–100. Press **P** to switch projection, double-click
   to focus and use **场景树** to inspect individual instances.
5. For repeatable scene reviews, define `view.cameras` and
   `view.reference_size` as in “Review a scene from named cameras” in
   `DEVELOPMENT.md`. Check the layout with `& $aa scene validate $path -Json`
   and list camera IDs with `& $aa scene cameras $path -Json`. Open a
   specific view with `& $aa view $path -Camera $id -Json` or select it in
   **相机** in the existing tab. Use **锁定相机** to hold the framing
   during edits. Save shared views in the source layout or its generator.
6. For fixed review images, use
   `& $aa scene capture $path -AllCameras -OutputDirectory $before -Json`
   or select one with `-Camera $id`. Use a fresh directory for each run.
   Inspect the contact sheet and relevant PNGs. After edits, capture to
   `$after` and run `& $aa scene compare $before $after -OutputDirectory $review -Json`.
   Check `settings_changed` before attributing differences to layout edits.
   See “Capture a scene” in `DEVELOPMENT.md` for optional browser dependencies.
7. For local transforms use either `yaw_deg` or `rotation_deg` (XYZ degrees,
   intrinsic YXZ), and a positive `scale` number or XYZ triple. Use **测量**
   for coordinates, distances, circles and a metre grid. **编辑** can export
   applied transform changes as `layout.patch.json`. For generated layouts,
   carry the edits into the generator. To update a hand-authored scene
   use `& $aa scene apply $path -Patch $patch -Json` against the original
   file. See “Edit a layout” and “Measure a scene” in `DEVELOPMENT.md`.

If the in-app browser is unavailable, provide the local URL and the PNG.
If the viewer fails, explain briefly and deliver the valid artifacts anyway.
Never upload the model for preview. Rerun `view` to reopen an expired link.
