# Draw with agent-art

Describe a square canvas in Python. Combine filled shapes, curved
outlines and strokes, then render at the size you want to deliver.

## Check a crystal at two sizes

After [setup](DEVELOPMENT.md), run the [crystal](examples/crystal.py)
from the checkout root in PowerShell 7.

```powershell
./scripts/agent-art.ps1 2d preview engines/2d/examples/crystal.py -Size 256 -OutputDirectory Build/2d/Crystal
./scripts/agent-art.ps1 2d export engines/2d/examples/crystal.py -Size 43 -OutputDirectory Build/2d/Small
```

Compare the transparent `Drawing.png` files at their native sizes.
Look for the pale edge of the top facet and the separate points of light
at lower right. The preview also shows the larger drawing against dark
blue in `Build/2d/Crystal/Preview.png`.

## Try curves and cutouts

Preview the [feather](examples/feather.py) and [key](examples/key.py)
at icon size.

```powershell
./scripts/agent-art.ps1 2d preview engines/2d/examples/feather.py -Size 43 -OutputDirectory Build/2d/Feather
./scripts/agent-art.ps1 2d preview engines/2d/examples/key.py -Size 43 -OutputDirectory Build/2d/Key
```

Look for the feather's golden shaft and the gaps between its barbs.
The hole in the key should show the preview background. Check the
transparent PNG on a light surface as well.

Copy the key recipe and increase `hole_radius` to enlarge the
[cutout](API.md#paths-and-holes). Try a wider [stroke](API.md#strokes)
on the border and check how much space remains in the hole. Preview
each change in a fresh directory. Keep the source with any helpers
you import.

See the [Python API and report](API.md), [architecture](ARCHITECTURE.md),
[tests](TESTING.md) and [project guidance](AGENTS.md).
