# Python API for 2D drawings

Write a trusted Python file with a zero-argument `build()` function returning
one [Canvas](src/agentart/drawing.py). A recipe may import helper modules
beside it. Module code runs with local file access, including imports.
The launcher puts this engine's `src` ahead of the recipe directory and
skips the recipe's `if __name__ == "__main__"` block.

```python
from agentart.drawing import Canvas


def build():
    paper = Canvas(size=100)
    paper.disc((50, 52), 42, fill="#77DDFF40")
    paper.polygon([(26, 63), (50, 90), (74, 63), (50, 12)], fill="#288ECF")
    paper.polygon([(26, 63), (50, 90), (50, 12)], fill="#99E8FF")
    return paper
```

## Draw on the canvas

| Operation | Inputs and effect |
| --- | --- |
| `Canvas(size=100)` | Start a transparent square with positive side length in design units. The origin is at the bottom left. X points right and Y points up. |
| `canvas.disc((x, y), radius, fill=...)` | Fill a circle with a positive radius in design units. |
| `canvas.polygon(points, fill=...)` | Pass at least three coordinate pairs in outline order. The final edge is implicit. Self-intersecting outlines use the even-odd fill rule. |

Use finite numbers for coordinates and lengths. Fractional positions are
valid. For `fill`, pass an sRGB color as `#RRGGBB` or `#RRGGBBAA`. Use
the full RGB values even for translucent colors. Alpha ranges from `00`
(transparent) to `FF` (opaque) and defaults to `FF`.

Later shapes paint over earlier ones. Use matching endpoints for
translucent facets that meet along an edge. Their opacity increases
wherever they overlap. The [renderer](ARCHITECTURE.md#from-a-recipe-to-pixels)
clips to the square and averages a 4×4 grid of samples for each output
pixel. Tiny details can disappear at smaller sizes. A fully transparent
result fails the build.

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
in design units, pixel size, shape count and relative paths
for the current images. Files from earlier runs can remain in a reused
directory. Check the exit status and the current result before reading
outputs. With `-Json`, successful commands return `ok` and absolute file
paths under `artifacts`, including `report`.
