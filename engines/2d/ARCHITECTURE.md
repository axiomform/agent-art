# 2D engine architecture

The [CLI](scripts/cli.ps1) selects a command and resolves the caller's
paths. [Setup](scripts/setup.ps1) and [runtime selection](scripts/runtime.ps1)
own the checkout's virtual environment and dependency cache. Each command
starts a fresh interpreter in isolated mode with bytecode writes disabled.

## From a recipe to pixels

1. The [runner](scripts/run.py) places the engine source first on the
   Python import path and the recipe directory second. It executes the
   trusted module and calls the selected zero-argument function once.
   Recipes have the same file access as the user.
2. A [Canvas](src/agentart/drawing.py) records geometry and straight-alpha
   sRGB colors in paint order. It owns the square design space and stays
   independent of the rendering libraries, output size and file paths.
   A [path builder](src/agentart/paths.py) records contours in design
   units. Each drawing call snapshots its points, commands and
   [styles](src/agentart/paints.py).
   The renderer constructs an even-odd Skia path from these commands.
   Boolean combinations capture both operands and resolve in local
   coordinates before clipping, filling or stroking the result.
3. The [renderer](src/agentart/rendering.py) maps the upward Y axis to
   image rows once, preserving fractional coordinates. Skia clips and
   paints the shapes in order on a transparent CPU surface using
   source-over compositing by default. When the first shape is a disc, Skia can
   write its antialiased coverage directly because the destination is
   still transparent black. The surface stores premultiplied sRGB colors
   in RGBA F16 to preserve color precision at low alpha.
4. [Pixel conversion](src/agentart/_pixels.py) uses NumPy to average
   each 4×4 block of premultiplied samples before converting the result
   to straight-alpha RGBA8. It processes strips of rows to limit memory
   for float32 sums. In areas with little detail, a block of identical
   RGBA samples needs only one sample multiplied by 16. Mixed blocks
   retain the same summation order whether processed individually or
   across a whole strip. Pixels whose alpha rounds to zero have zero RGB.
   Pillow receives an independent image that remains valid after the
   Skia surface and its buffer are released.

## Coordinates and paints

Transforms, clips, groups and masks record ordered children. A successful
block appends one immutable scope to its parent. An exception escaping a
block discards its pending children. The report counts drawing operations
inside the scopes. The renderer saves and restores the Skia canvas at
each boundary, including the local transform and intersected clip. Only
the first disc at the root can assume a transparent destination.

Paths, stroke widths and gradient coordinates share the local design
space. Scaling precedes counterclockwise rotation and translation. The
renderer maps [gradient stops](API.md#gradients) to clamped Skia shaders
and interpolates premultiplied sRGB values. RGB at a fully transparent
stop therefore contributes no tint to the fade.

## Reuse and isolation

`draw` copies the source's completed operations into the current scope.
The destination supplies the transform and clipping. A motif can extend
beyond its own canvas and still be visible when placed in a drawing.

A [group](API.md#reuse-artwork-and-composite-layers) isolates its children
on a transparent Skia layer. On restore, the layer paint applies blur,
then a drop shadow from the filtered alpha, then opacity and blending.
For a mask, the renderer isolates the content and paints a second
layer from the mask source. Destination-in multiplies the content by
the completed mask's alpha before the content reaches its parent. The
report excludes all mask-source operations.

For flat lists of shapes, the renderer passes Skia conservative bounds
for the layer input, including stroke extents and a sample of padding.
Skia accounts for the filter footprint. For nested scopes, the renderer
leaves the layer bounds to Skia. An offscreen origin change can affect
edge rounding. See [filter checks](TESTING.md#measure-rendering-performance).

## Edge coverage

Skia antialiases isolated shapes so fine details can contribute even
when they fall between sample centers. Independently antialiasing two
adjoining polygons can leave a translucent seam. When two polygons share
an edge in either direction, the renderer disables Skia antialiasing for
both polygons and lets the 4×4 average smooth their edges. Overlapping
bounding boxes alone do not establish a shared edge.

At a T-junction, a long edge on one side meets shorter segments on the
other. Skia can round their slopes differently. The renderer
[splits the long edge](src/agentart/_edges.py) at the adjoining
vertices in the temporary path so both sides
use the same segments. It sorts the neighboring vertices once per polygon
and uses binary search to find those strictly between each pair of
endpoints in coordinate order. Only collinear candidates become joints,
in the direction of the edge. The recipe's geometry and paint order stay
intact.

Only visible polygon fills within the same scope participate in edge
matching. Separate Bézier paths receive independent antialiasing.
A centered stroke follows the original outline in one pass, including
joins and caps. It paints over the fill using source-over even on a
first disc. The two passes count as one shape in the report.

## Publication

The runner rejects a fully transparent drawing. Pillow encodes the same
transparent image for preview and export. For preview, Pillow also
composites that image onto a separate background. The runner stages
the PNGs in a temporary directory under the destination.
It replaces each output individually, then publishes the
[report](API.md#preview-and-export) last. Check the command result before
using its files. Only the current report lists the images for that run.

The recipe and imported helpers remain the author's editable source.
Builds have no persistent session or live viewer. Use separate output
directories to preserve comparisons. See [testing](TESTING.md) for the
observable behavior at the pixel and process boundaries.
