# Python API for 2D drawings

Write a trusted Python file with a zero-argument `build()` function returning
one [Canvas](src/agentart/drawing.py). A recipe may import helper modules
beside it. Module code runs with local file access, including imports.
The launcher puts this engine's `src` ahead of the recipe directory and
skips the recipe's `if __name__ == "__main__"` block.

This pendant uses one path with two closed contours. The smaller contour
leaves a hole for the cord.

```python
from agentart.drawing import Canvas, Path, Stroke


def build():
    canvas = Canvas(size=100)
    pendant = (
        Path().move_to((50, 92))
        .cubic_to((15, 60), (5, 10), (50, 10))
        .cubic_to((95, 10), (85, 60), (50, 92))
        .close()
    )
    pendant.move_to((42, 64)).quad_to((50, 80), (58, 64))
    pendant.quad_to((50, 48), (42, 64)).close()
    canvas.path(pendant, fill="#288ECF", stroke=Stroke("#99E8FF", width=3))
    glint = Path().move_to((30, 36)).quad_to((30, 42), (34, 49))
    canvas.path(glint, stroke=Stroke("#FFFFFF", width=4, cap="round"))
    return canvas
```

## Draw on the canvas

Start with `canvas = Canvas(size=100)` for a transparent square. Its positive
side length sets the scale in design units. The origin is at the bottom
left. X points right and Y points up. Use finite numbers for coordinates
and lengths. Fractional values are valid.

Pass `fill=`, `stroke=` or both as keyword arguments after the geometry.
Lines and polylines take only a stroke. A fill or stroke color can be
a solid sRGB string or a [gradient](#gradients). Use `#RRGGBB` or
`#RRGGBBAA` for solid colors. Keep full RGB values even for translucent
colors. Alpha ranges from `00` (transparent) to `FF` (opaque) and defaults
to `FF`.

| Operation | Inputs and effect |
| --- | --- |
| `canvas.disc(center, radius, ...)` | Circle with a positive radius. |
| `canvas.ellipse(center, rx, ry, ...)` | Ellipse with positive horizontal and vertical radii. |
| `canvas.rect((x, y), width, height, radius=0, ...)` | Lower-left corner and positive dimensions. The corner radius can range from zero to half the shorter side. |
| `canvas.polygon(points, ...)` | At least three coordinate pairs in outline order. The final edge is implicit. Self-intersections use even-odd fill. |
| `canvas.line(start, end, stroke=...)` | One segment between two points. |
| `canvas.polyline(points, stroke=...)` | At least two points forming one continuous open stroke. |
| `canvas.path(path, ...)` | One or more [contours](#paths-and-holes) made of lines or Bézier curves. |

Later shapes paint over earlier ones. Keep adjacent facets in the same
block and use polygons with matching endpoints, as in the
[crystal](examples/crystal.py). The renderer
[matches shared polygon edges](ARCHITECTURE.md#edge-coverage) and
antialiases separate paths independently.

## Strokes

Use `Stroke(color, width, *, cap="butt", join="miter")` for a centered
outline. The width must be positive. A width of 2 on a 100-unit canvas
spans 4 pixels at a 200-pixel output size. The stroke goes over the fill.
Translucent colors gain opacity where they overlap.

- `cap` controls open ends. `"butt"` stops at the endpoint. `"round"` and
  `"square"` extend by half the stroke width.
- `join` controls corners. Choose `"round"`, `"bevel"` or `"miter"`. A miter
  falls back to a bevel past the miter limit of 4.

For a translucent bend, draw one polyline so the segments share a join.
Separate lines can increase opacity where their caps overlap.

## Paths and holes

Start with `Path()`. The contour methods below add to the same path and
return it. Pass each point as an `(x, y)` pair.

1. Start each contour with `move_to(point)`.
2. Add at least one segment with `line_to(point)`, `quad_to(control, end)`
   or `cubic_to(control1, control2, end)`.
3. Use `close()` to join the last point to the start. Every contour needs
   an explicit `close()` for a fill. A stroke alone can follow open or
   closed contours. Start a new contour with another `move_to`.

For a hole, put the inner and outer contours in the same path as in the
[key](examples/key.py). Even-odd fill alternates painted and unpainted
areas each time a boundary is crossed, regardless of contour direction.
Earlier shapes show through the unpainted areas. `canvas.path` takes a
snapshot, so adding more segments later leaves earlier drawings intact.

To combine closed paths `a` and `b`, use `a.union(b)` for their combined
area, `a.intersection(b)` for their overlap, `a.difference(b)` for the
part of `a` outside `b` or `a.xor(b)` for the regions in exactly one path.
Each operation returns an immutable result and preserves both inputs.
Chain operations or pass the result to `canvas.path` or `canvas.clip`.

The [renderer](ARCHITECTURE.md#from-a-recipe-to-pixels) clips to the
square and averages a 4×4 grid of samples for each output pixel. Check
fine details like the [feather](examples/feather.py) at the intended
size. A fully transparent result fails the build.

## Gradients

Import either gradient from `agentart.drawing`. Use it directly as a
fill or as the color in `Stroke`.

- `LinearGradient(start, end, stops)` runs between two distinct points.
- `RadialGradient(center, radius, stops)` runs from the center to a
  positive radius, as in the [flame](examples/flame.py).

Supply at least two `(offset, color)` pairs. Offsets must start at 0,
increase strictly and end at 1. Use solid colors at the stops. The
renderer interpolates premultiplied sRGB colors and extends the endpoint
colors beyond the gradient. Positions are in local design units.

## Transform and clip

Use a `with` block to change coordinates or restrict paint to a path.
These blocks can nest. Leaving a block restores the enclosing settings.
If an exception escapes a block, the canvas discards that block's
drawing operations.

- `canvas.transform(translate=(0, 0), rotate=0, scale=1)` scales, rotates
  counterclockwise in degrees about the local origin, then translates.
  Use one nonzero factor or a pair `(sx, sy)` of nonzero factors.
  For example, `scale=(-1, 1)` mirrors left and right. The
  [magic circle](examples/magic_circle.py) rotates a mirrored petal
  around the center.
- `canvas.clip(path)` keeps paint inside a closed path using even-odd
  fill. Nested clips intersect. The [potion](examples/potion.py) uses
  an outer clip for the glass and an inner transform for the liquid.

This recipe places a striped gem at the center. Both its gradient and
its highlight turn with the shape.

```python
from agentart.drawing import Canvas, LinearGradient, Path


def build():
    canvas = Canvas()
    diamond = (Path().move_to((0, 40)).line_to((30, 0))
               .line_to((0, -40)).line_to((-30, 0)).close())
    color = LinearGradient((0, -40), (0, 40), [(0, "#21358F"), (1, "#57F3DE")])
    with canvas.transform(translate=(50, 50), rotate=20):
        canvas.path(diamond, fill=color)
        with canvas.clip(diamond):
            canvas.rect((-30, 8), 60, 10, fill="#FFFFFF80")
    return canvas
```

## Reuse artwork and composite layers

The [shield](examples/shield.py) uses a separate `Canvas` for a rivet
and another for a fading reflection.

- `canvas.draw(source)` paints a copy in the current coordinates.
  Translate the same rivet to several positions around the rim.
- `with canvas.mask(source):` uses the source's alpha to control how much
  of the artwork inside the block shows through. A gradient mask fades
  the reflection across the enamel. The mask's RGB values have no effect.

Both operations take a snapshot. Close all blocks in the source first.
Each source unit maps to one local unit, even for canvases of different
sizes. Use a transform to scale or move a copy.

Use `with canvas.group(opacity=1, blend="normal", blur=0, shadow=None):`
to paint into a transparent layer. The renderer blurs the layer, casts
its shadow, then applies opacity and blend mode to the combined result.
Two opaque shapes in a group with `opacity=0.5` contribute half opacity
even where they overlap.

- `opacity` ranges from 0 to 1.
- `blend` accepts `"normal"`, `"multiply"`, `"screen"`, `"overlay"`,
  `"darken"`, `"lighten"` or `"plus"`.
- `blur` is the nonnegative Gaussian standard deviation in local units.
- For a shadow, import `Shadow` from `agentart.drawing` and pass
  `Shadow((dx, dy), blur, color)`. Use a local offset, the same blur
  units and a solid color. A negative Y offset moves the shadow down.

## Preview and export

After [setup](DEVELOPMENT.md), run the [crystal example](examples/crystal.py)
from the checkout root.

```powershell
./scripts/agent-art.ps1 2d preview engines/2d/examples/crystal.py -Size 256
./scripts/agent-art.ps1 2d export engines/2d/examples/crystal.py -Size 48 -OutputDirectory Build/2d/Badge -Json
```

Use `-Entry` for a different function and `-Size` for a pixel width from 1
to 1024, default 256. Without `-OutputDirectory`, results go under
`Build/2d/Preview/<name>/` or `Build/2d/Export/<name>/`. The name is the
recipe filename without its extension, with `-<entry>` appended for a
non-default entry.

Both commands produce a straight-alpha RGBA8 **Drawing.png** and a
**Report.json**. For the same drawing at the same size, preview and export
write identical **Drawing.png** bytes. Preview adds **Preview.png**, a
same-size RGB image over dark blue (`#10223C`).

The version 1 report identifies the engine, name, entry, canvas size
in design units, pixel size, shape count and relative paths for the
current images. The report's `shape_count` matches `canvas.shape_count`
after all blocks close. A path with multiple contours, fill and stroke
counts once. Each `canvas.draw` counts the shapes in that copy.
Transforms, clips, groups, masks and shapes used only to define a mask
add no shapes of their own.

Files from earlier runs can remain in a reused directory. Check the exit
status and the current result before reading outputs. With `-Json`,
successful commands return `ok` and absolute file paths under `artifacts`,
including `report`.
