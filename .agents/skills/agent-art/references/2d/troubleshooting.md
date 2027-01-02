# Diagnose a 2D build

If the CLI is missing, [check the embedded copy](../projects.md#use-the-pinned-checkout).
For runtime selection and offline installation see `DEVELOPMENT.md` under
the 2D `agentart.engine_root`. Use the host's setup command when provided.

- **`python_unavailable`** — run `& $aa 2d setup -Json`. Setup needs Windows x64
  and 64-bit CPython 3.13 with `venv`. To select it explicitly, use
  `& $aa 2d setup -PythonPath $pythonExe` with the interpreter's full path.
- **`setup_failed` or `probe_failed`** — read `error`. Check the base
  interpreter and the checkout's dependency lock. Rerun setup after a
  lock change.
- **`drawing_failed`** — check the resolved recipe, entry and pixel size.
  For import errors, preserve sibling modules and their directory structure.
  2D searches the engine before the recipe directory and has no `-ImportRoot`.
  For an empty drawing, check clipping, opacity and coordinates. The origin
  is at bottom left, with Y increasing upward.

After setup, recheck `& $aa 2d doctor -Json` before rendering.
After a failure, ignore any old PNGs in the output directory. On success
use the absolute `artifacts` paths from `-Json`. Paths in `Report.json`
are relative to that report's directory.
