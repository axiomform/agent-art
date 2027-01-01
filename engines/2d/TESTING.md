# Verify 2D drawings

After [setup](DEVELOPMENT.md), run from the agent-art root.

```powershell
./scripts/verify.ps1 -Engine 2d
```

The [suite](scripts/verify.ps1) runs `doctor` in the selected Python
environment and checks four boundaries.

- [Geometry](tests/test_geometry.py) checks path snapshots, open and
  closed contours, stroke options, gradients and scope validation without Skia.
- [Rendering](tests/test_rendering.py) checks one-pixel bars at odd and
  even sizes, fractional placement, clipping, even-odd fill and low-alpha
  colors after PNG encoding. Adjoining translucent faces must keep their
  original opacity along a shared edge, including multiple T-junctions.
  Overlapping faces must blend. A first disc must match source-over on
  transparent pixels. Flat and mixed sample blocks must give the expected
  RGBA values across strip boundaries. Stroke checks cover thin lines,
  caps, joins, outline placement, curved holes and overlapping colors.
  [Compositing](tests/test_compositing.py) covers nested transforms and
  clips, gradient coordinates, clamping, premultiplied fades, path
  operations, canvas reuse, masks, isolated opacity, blend modes and
  transformed shadows.
- [Recipes and CLI](tests/test_drawing.py) check paint order, the upward Y
  axis, entry points, invalid inputs, failure diagnostics and report
  contents. Recipe logging must leave JSON output readable. For the
  43-pixel crystal, preview and export must produce identical
  `Drawing.png` bytes. All 374 pixel centers more than one pixel inside
  the main outline must remain fully opaque. The key must keep its
  transparent opening in preview and export. The other recipes keep
  a transparent margin at 43 px, including the shadow on the shield.
- [Setup](tests/test_setup.ps1) installs offline in a disposable embedded
  copy without the 3D engine. It tests repair of missing and damaged
  wheels, dependency version diagnostics, interpreter selection, preview
  and export.

For rendering changes, [try the examples](README.md) at 43, 256 and 1024 px.
Inspect the transparent PNG on light and dark surfaces. Keep the small
version at native size when judging the outline. For installation or
dispatcher changes, also run the [isolation checks](../../TESTING.md#isolation).

## Measure rendering performance

Run the [benchmark](scripts/benchmark.py) from the checkout root on an idle
machine. Use the same interpreter, dependencies and options on both revisions.

```powershell
./Build/2d/venv/Scripts/python.exe -I -B -X utf8 engines/2d/scripts/benchmark.py
./Build/2d/venv/Scripts/python.exe -I -B -X utf8 engines/2d/scripts/benchmark.py --cases crystal overlapping-polygons --sizes 256 1024 --runs 5 --json
./Build/2d/venv/Scripts/python.exe -I -B -X utf8 engines/2d/scripts/benchmark.py --cases shield --sizes 43 256 1024 --runs 3
```

Each row reports medians from five fresh processes by default. The cases
include all seven recipes in [examples](examples). Compare `solid`, `linear`
and `radial` for the same full-canvas rectangle with different paints.
The other cases use 256 translucent discs or 32 translucent polygons of 64
vertices each. They compare separated shapes with the
same shapes clustered at the center. The default sizes are 43, 256 and
1024 pixels.

- `startup` includes Python launch and imports. `recipe` builds the canvas.
- `render` includes surface allocation, polygon preparation, drawing,
  downsampling, alpha conversion and construction of the Pillow image.
  The stage timers run inside this interval. Allocation can defer memory
  costs until the first draw. Medians need not add up to the total.
  The drawing timer includes path construction, shaders and layer filters.
- `png` measures the first transparent PNG encoded in memory. The benchmark
  excludes PowerShell, disk output and preview compositing.
- Times are in milliseconds. `peak_mib` is the process peak working set in MiB.

Use the [shield](examples/shield.py) to measure blur, shadow and mask
costs. Large filtered layers can take seconds at 1024 px. When changing
layer bounds, compare the alpha and premultiplied colors to a full-layer
render at each size. Check for cut-off glows, caps and shadows as well
as small rounding differences at edges. Preview and export at the same
size must still agree byte for byte. Times vary with machine workload.
