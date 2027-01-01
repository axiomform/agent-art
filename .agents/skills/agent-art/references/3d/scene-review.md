# Review a scene

## Check the actual input

For two existing capture directories, skip straight to [comparison](#compare-captures).
Otherwise set `$scene` to the runnable `*.scene.json`. These commands read
the layout and its assets without opening a listener.

```powershell
$state = & $aa 3d scene validate $scene -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$state.ok) { throw $state.error }
$views = & $aa 3d scene cameras $scene -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$views.ok) { throw $views.error }
$state
$views.cameras
```

- Check `status` as well as `ok`. A followed session can be `running` or
  `failed` while the last committed asset still renders. Identify that version
  and resolve the [build issue](troubleshooting.md) before claiming an update.
- Compare asset, node, guide and camera counts with the intended layout.
  Check exact camera IDs and `reference_size`. A valid older build can have
  no named cameras. Verify the source and its generated copy if they differ.
- Inspect the actual scene in the [live tab](workflows.md#interactive-preview)
  or a capture. The renderer resolves GLB mount names during assembly.
  A missing or duplicate mount can fail here even after validation.

## Pick views and measure

Use **场景树** to select, focus or isolate instances. Double-click to focus,
F to fit visible objects and P to switch projection in free view. Check the
whole scene again after isolating a detail.

- Use orthographic plans for spacing and side views for heights. Check
  important approaches from the intended viewing positions. For a fixed
  game camera, take the project's target offset, projection, vertical field
  of view and zoom range from its design. Sample relevant positions and
  zoom limits. A static preset represents one moment of a following camera.
- Save repeatable views in `view.cameras` with stable, case-sensitive IDs
  and a shared `view.reference_size` of `[width, height]`. Supply a world
  `target` plus either `position` or `yaw_deg`, `pitch_deg` and `distance`.
  Yaw 0 looks along +Z, positive pitch looks down. Use vertical `fov_deg`
  (15–100°) for perspective or `ortho_height` in metres for orthographic.
  See the [two-camera example](scenes.md#build-the-layout).
- Select **相机** and **锁定相机** to hold framing during edits. **恢复**
  returns to a preset. Temporary or imported views are local to the tab.
  Copy shared presets to the source layout or generator when authoring.
- In **测量**, pick world points on visible surfaces. For clearance, measure
  between the facing edges of the objects. Record endpoints, units and
  the relevant result from **两点测距** (straight-line 3D, horizontal XZ,
  or signed height B minus A). **半径圆** is horizontal. Use 3D distance
  for reach across elevations. **世界网格** lies at Y = 0.
- For persistent marks, use **复制标记 JSON** and add uniquely identified
  `distance` or `circle` entries to top-level `guides`. They stay fixed in
  world space as objects move. Recheck endpoints after edits. Exported
  images omit guides, measurements, the world grid and handles. Report values
  separately.

## Capture repeatable images

For a quick PNG or ZIP, the viewer includes current visibility, applied
local edits and display settings. Its batch includes temporary presets.
CLI captures read the file on disk. [Persist intended edits](scenes.md#preserve-interactive-changes)
first. For review-only work leave the source intact and identify which
state the images show.

Choose new or empty directories for `$before`, `$after` and `$review`. Run
this once before editing. Repeat with `$after` when the scene is ready.

```powershell
$shot = & $aa 3d scene capture $scene -AllCameras -OutputDirectory $before -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$shot.ok) { throw $shot.error }
$shot.status
$shot.contact_sheet
```

Use `-Camera $id` instead of `-AllCameras` for one named view. Omitting both
requires `view.default_camera`. For a scene with no presets, use the live
view or define cameras when authoring. See [capture dependencies](troubleshooting.md)
if unavailable.

Check `status` and open `ContactSheet.png` and the relevant full-size PNGs.
Find each image by its `file` in `Capture.json`. Look for blocked sightlines,
floating or intersecting surfaces, repetitive placement and competing focal
points. Check routes, scale and visual hierarchy at actual viewing distance.

## Compare captures

Use two intact CLI capture directories with their manifests and PNGs.
A viewer ZIP is for image delivery. Comparison works offline without the
scene, browser or Blender.

```powershell
$diff = & $aa 3d scene compare $before $after -OutputDirectory $review -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$diff.ok) { throw $diff.error }
$diff.comparisons
$diff.report
```

Check the capture manifests for asset revisions, GLB digests, hidden nodes
and build status before attributing a difference to a layout edit. Inspect
the paired images or `Report.html`. A is on the left and B on the right.

| Status | Interpretation |
| --- | --- |
| `settings_changed` | Read `changes`. Match framing, resolution and render settings before judging a layout change. |
| `changed` | Same settings, different PNG bytes. Inspect the visual effect at each affected camera. |
| `unchanged` | Same settings and identical PNG bytes. Changes outside this view can still exist. |
| `added` / `removed` | The exact camera ID exists on one side only. Check for renames. |

Report findings by viewpoint and design constraint. Keep `Compare.json`,
`Report.html` and the generated PNGs together. Leave movement, collision,
dynamic occlusion, runtime lighting and performance for in-engine checks.
