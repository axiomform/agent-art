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

## Place a motif or light a surface

Try a [transform or clip](API.md#transform-and-clip) to reuse geometry
and a [gradient](API.md#gradients) for smooth changes in color or opacity.

```powershell
./scripts/agent-art.ps1 2d preview engines/2d/examples/magic_circle.py -Size 256
./scripts/agent-art.ps1 2d preview engines/2d/examples/potion.py -Size 256
./scripts/agent-art.ps1 2d preview engines/2d/examples/flame.py -Size 256
```

In `Build/2d/Preview/`, open `Preview.png` under each recipe's name.
Try these changes on copies and use a fresh output directory for each.

- Set `spokes` to 6 in the [magic circle](examples/magic_circle.py)
  and count the mirrored petals.
- Set `level` to 30 in the [potion](examples/potion.py) and check
  that the liquid stays inside the glass.
- Adjust the `halo` colors in the [flame](examples/flame.py) and
  compare the glow on light and dark backgrounds.

## Combine parts in a shield

Open the [shield recipe](examples/shield.py) to see how a
[group or mask](API.md#reuse-artwork-and-composite-layers)
affects several shapes at once.

```powershell
./scripts/agent-art.ps1 2d preview engines/2d/examples/shield.py -Size 256
```

In a copy, lower the opacity of the glow around the moon and star.
Check that the glow dims while the sharp shapes stay bright. Inspect
the edge of the transparent `Drawing.png` for any clipped shadow.

See the [Python API and report](API.md), [architecture](ARCHITECTURE.md),
[tests](TESTING.md) and [project guidance](AGENTS.md).
