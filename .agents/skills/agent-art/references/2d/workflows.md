# Draw a transparent PNG

Set `$aa` to the [embedded CLI](../../SKILL.md). Use a fresh directory for
each experiment. Keep the editable Python file in the author's project.
For an existing drawing, locate that file and review the last image first.

1. Run `$info = & $aa 2d doctor -Json | ConvertFrom-Json`. If the environment
   needs setup, see `DEVELOPMENT.md` under `$info.agentart.engine_root`.
   Install with `& $aa 2d setup` and recheck the result.
2. Consult `API.md` in that engine directory. Choose `examples/crystal.py`
   for facets with shared polygon edges, `examples/feather.py` for curves
   and strokes or `examples/key.py` for a hole made from two closed
   contours in one path. Keep canvas units consistent and name the parts
   you expect to revise. Use a single path or polyline for a continuous
   stroke so translucent segments share a join.
3. Render the trusted recipe with the intended output size, for example
   `& $aa 2d preview ./crystal.py -Size 128 -OutputDirectory ./Build/CrystalA -Json`.
   Check the exit code and `ok` before using files.
4. Inspect `Drawing.png` on a light surface and `Preview.png` on its dark
   background. Check the silhouette, open gaps, stroke ends and clipping
   at actual size. Rebuild at the smallest intended size in another
   directory if needed.
5. Deliver the recipe, transparent `Drawing.png` and useful review images.
   The preview background belongs only to the review. Keep earlier builds
   for comparison. 2D has no session store or browser viewer.
