# Environment and failures

- If the CLI is missing, [check the pinned checkout](../projects.md#use-the-pinned-checkout).
- For Blender setup, follow the host's build instructions or run
  `& $aa 3d setup` with the [embedded CLI](../../SKILL.md). See its
  `engines/3d/DEVELOPMENT.md` for the optional `-BlenderPath` argument.
- `& $aa 3d doctor -Json` reports the required runtime and path. An explicit executable
  on doctor is a one-time override. Pass it again to `session build` or configure
  it in this checkout. The engine uses Blender's bundled Python.
- For `missing_dependency`, inspect `dependencies` on the target session.
  Check the trusted import root and [rebind a saved copy](projects.md#rebuild-a-saved-copy)
  when rebuilding it.
- A failed build publishes no revision. Read `stage`, `diagnostics`, and `log`
  if present. On resuming use `last_attempt`. Repair the working source,
  settings or missing dependency before retrying. Leave manifests untouched.
  A failed inspection's report may identify invalid UVs, geometry or weights.
- On `busy`, wait for the writer and check status. If the draft changed during
  a build, compare its source with the frozen version before editing again.
  On a damaged snapshot inspect history for a healthy version and preserve
  unbuilt work with `restore -Backup`. Don't bypass verification.

## Scene and viewer

- If the tab looks stale, run `& $aa 3d scene validate $scene -Json` on the
  displayed file. A failed refresh leaves the last working scene visible.
  Check the active layout path, asset `revision` pins and each followed
  session's `current` and `last_attempt`. A restore can change `current`.
- For `unsafe_path` or `not_found`, check relative paths under the scene
  directory, missing builds and requested revisions. For attachment errors,
  verify the exact mount name exists only once in the parent GLB.
- If synchronization pauses, finish the drag and apply or resolve pending
  numeric input. Export the [layout patch](scenes.md#preserve-interactive-changes)
  before any reset. Reconcile a conflicting file with the user's changes.
  Asset rebuilds alone preserve applied local edits.

## Capture and comparison

`scene capture` needs Node.js 22.14+, Playwright Core and a local WebGL 2
browser on Windows. For `capture_unavailable`, check the reported dependency.
If viewer packages are missing, derive their directory from the absolute
`$aa` path. This works from the host without Blender or a doctor run.

```powershell
$repo = Split-Path -Parent (Split-Path -Parent $aa)
$viewerRoot = Join-Path $repo 'engines/3d/viewer'
npm ci --prefix $viewerRoot --omit=dev
if ($LASTEXITCODE) { throw 'Viewer dependency installation failed' }
```

Use `npm ci --prefix $viewerRoot` for a development install. Select a
Chromium executable with `$env:AGENT_ART_BROWSER` if needed. The shipped
viewer can export PNGs and ZIPs without this setup.

Use fresh output directories. For `invalid_capture` check that each input
has its original `Capture.json` and matching unmodified PNGs. Recover the
original set or recapture a reproducible version. Preserve earlier results.
