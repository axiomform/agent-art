# Draw a transparent PNG

For image review alone, inspect the supplied PNG at its intended size and
skip setup and rendering. For a revision, review the last image and locate
the [maintained source](../projects.md#find-what-the-next-build-reads).
To check the build environment, use the [embedded CLI](../../SKILL.md).

```powershell
$info = & $aa 2d doctor -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$info.ok) { throw $info.error }
if ($info.engine -cne '2d') { throw 'Expected the 2D engine' }
```

See [setup and drawing failures](troubleshooting.md) if this fails.

## Choose the recipe

Use the engine's `API.md`. The default `build()` takes no arguments and
returns one `agentart.drawing.Canvas`. Keep helper modules beside the recipe.
Choose a consistent design size and name the parts you expect to revise.

- Use `crystal.py` for shared polygon edges, `feather.py` for curves and
  strokes or `key.py` for a hole made from two closed contours in one
  path. Use a single path or polyline for a continuous stroke.
- Use `magic_circle.py` for repeated motifs in local coordinates,
  `potion.py` for clipping to a silhouette and `flame.py` for fading
  gradients. Keep gradient positions in the same local units as the
  shapes they shade.
- Use `shield.py` for combining paths, reusing a motif and controlling
  several parts together. Clip for a hard boundary, mask for varying
  opacity and group for one shadow or fade across overlapping parts.

## Render and inspect

This example reads the bundled crystal from the selected engine. To adapt
it, copy it into the author's workspace first. For a project drawing, set
`$recipe` to the actual source, `$entry` to its function and `$size` to the
target pixel width (1–1024). Use a fresh scratch directory for each trial.

```powershell
$recipe = Join-Path $info.agentart.engine_root 'examples/crystal.py'
$entry = 'build'
$size = 128
$scratch = Join-Path ([IO.Path]::GetTempPath()) "agent-art-2d-$(New-Guid)"
$preview = & $aa 2d preview $recipe -Entry $entry -Size $size -OutputDirectory $scratch -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$preview.ok) { throw $preview.error }
$preview.artifacts
```

Inspect `artifacts.drawing` (`Drawing.png`) on a light surface and
`artifacts.preview` (`Preview.png`) on its dark background. Check the
silhouette, open gaps, stroke ends and clipping at actual size. Rebuild
at the smallest intended size in another directory if needed.

## Deliver a rebuildable drawing

Deliver the transparent `Drawing.png` and useful review images. Keep the
recipe, local helpers and data together with their relative paths. Include
the actual entry, size and runnable host command. For a portable copy, set
`$recipe` to the delivered file and `$out` to a new directory, then verify
the copy from its destination.

```powershell
$export = & $aa 2d export $recipe -Entry $entry -Size $size -OutputDirectory $out -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$export.ok) { throw $export.error }
$export.artifacts.drawing
```

Compare the rebuilt PNG with the delivered one. For the same deterministic
drawing and size, preview and export produce identical `Drawing.png` bytes.
The dark background is for review only. 2D has no session store or browser viewer.
