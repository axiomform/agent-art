# Review the rendered object

Open the contact sheet and inspect individual views at full resolution.
Choose paths from the successful result for this build.

- **Session** — `$b.artifacts.preview` and the values of `$b.artifacts.views`
  are absolute paths in the `session build -Json` response. Use
  `$b.artifacts.report` for the inspection data.
- **[One-off preview](projects.md#running-a-recipe)** — `Report.json` lists
  the sheet in `artifacts.preview` and each PNG in `preview.views.<name>.file`.
  Resolve these relative to the report directory. With `$report` loaded
  using `ConvertFrom-Json`, the following works for both layouts.

```powershell
Join-Path $scratch $report.artifacts.preview
$report.preview.views.PSObject.Properties | ForEach-Object { Join-Path $scratch $_.Value.file }
```

Check what is visible against the brief and use the report to test
quantitative constraints.

- Read the silhouette at thumbnail size. Is the focal feature recognizable?
  Check side thickness, front and back, joins, floating pieces, clipping and
  negative space. In a lantern, check whether posts hide the luminous core.
- Check contrast between materials and the placement of UV artwork. When
  refining the shape, try `-Clay` on `preview` or `session build` for matte
  images. The GLB retains its colors. A session build adds a revision and
  inherits clay on later builds. Restore the intended material for delivery.
  For a map try `-Layout overview`. Add `-Reframe` when switching session layouts.
- Check dimensions in metres, mount positions and warnings. Source vertices
  and exported vertices differ at hard edges and UV seams. Clean topology
  alone says little about fit, intersections or aesthetics.
- Refine specific problems. Keep a useful baseline and explain consequential
  edits. For scale comparisons, reuse a frame that fits both versions. If
  the larger model clips, fit it with `-Reframe` in a session, then use its
  revision number with `-FrameFrom` when building the smaller version.
  A one-off `preview -FrameFrom` takes a preview report path instead.

When an asset belongs to a scene, [check the assembly](scene-review.md) at the
intended viewing distance. Verify scale, contact with nearby surfaces and
mounts, and the silhouette against its surroundings. Inspect several
instances after changing a shared model. If just one instance obstructs
a view, consider its placement before changing the shared geometry.

## Compare model revisions

Use revision numbers from the same working session for `$before` and `$after`.

```powershell
$diff = & $aa 3d session compare $s $before $after -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$diff.ok) { throw $diff.error }
$diff.preview
$diff.comparison.framing
$diff.comparison.materials.textures
```

View the comparison PNG. Deltas are B minus A. When `comparable` is false,
use the dimensions and read `reasons` before drawing conclusions from scale.
For a pure recolor, check the image, unchanged bounds, triangle count and
attachment transforms. Look for `changed.BaseColor` and check `Emission`
and `MetallicSmoothness` separately. A map in `unknown` lacks comparable
content. Confirm emission visually and in the GLB if needed.
