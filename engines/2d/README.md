# Draw with agent-art

Describe a square canvas in Python. Paint translucent discs and filled
polygons in order. Render at the size you want to inspect or deliver.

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

To try a different palette, copy the recipe, change the facet colors
and preview it in a fresh directory. Keep the source file with any
helpers you import. Review uses the PNGs directly.

See the [Python API and report](API.md), [architecture](ARCHITECTURE.md),
[tests](TESTING.md) and [project guidance](AGENTS.md).
