# Verify 2D drawings

After [setup](DEVELOPMENT.md), run from the agent-art root.

```powershell
./scripts/verify.ps1 -Engine 2d
```

The [suite](scripts/verify.ps1) probes the selected Python environment
and runs [drawing and CLI tests](tests/test_drawing.py). Check paint order,
the upward Y axis, RGBA composition, invalid inputs, recipe entry points,
failure diagnostics and identical transparent output for a 43-pixel
preview and export. Recipe logging must leave JSON output readable.

For rendering changes, [try the crystal](README.md) at both sizes.
Inspect the transparent PNG on light and dark surfaces. Keep the small
version at native size when judging the outline. For installation or
dispatcher changes, also run the [isolation checks](../../TESTING.md#isolation).
