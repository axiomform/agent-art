# Resume, branch and save

Use `& $aa 3d session list -Json` for the temporary root, or add `-Root $root`
for the immediate children of a known persistent root. For a supplied session
path start directly with status. Disambiguate same-name pieces by path, brief
and image. Ask if the intended piece remains ambiguous.

```powershell
$state = & $aa 3d session status $s -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$state.ok) { throw $state.error }
Get-Content -LiteralPath $state.brief,$state.source -Raw -Encoding utf8
$history = & $aa 3d session history $s -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$history.ok) { throw $history.error }
```

- `current` is the draft's parent and usual framing reference. `latest` is the
  highest published number. A restored session can have different values.
  A new session has no baseline. A saved one can have no last attempt.
- `ok` on status only confirms the query. Read `last_attempt.status`, `dirty`,
  `dependencies` and warnings. The current preview belongs to the successful
  baseline even after an edit or failure. Check its report and view the image.
- Restore with `& $aa 3d session restore $s 1 -Json`. Add `-Backup` for an unbuilt
  draft. The live brief and later revisions survive. Rebuilding now branches.
  Keep the live brief accurate before each build. Brief-only edits do not set dirty.
- Check `entry` and `defaults`. Identical Python can produce different GLBs.
  Subsequent builds inherit size, layout, variant or clay. Choose `-Variant Ice`
  only if the model provides that key. Use `-DefaultMaterial` to clear overrides.
- Save the requested version to a **new** destination outside the session.
  This is especially useful for a temporary session. Prefer the user's output
  directory or an appropriate persistent art workspace, outside tracked source.

```powershell
$saved = & $aa 3d session save $s -Revision $chosen -OutputDirectory $destination -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$saved.ok) { throw $saved.error }
$copy = & $aa 3d session status $saved.session_path -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$copy.ok) { throw $copy.error }
$copy.origin
$copy.dependencies
```

The new workspace starts at revision 1 with the selected version's settings,
brief, source and artifacts. Its `origin` identifies the source version. Keep
the original session for the complete history and the live viewer. Share the
working session path for further edits alongside the saved artifact paths.
For host-dependent recipes, include the import root and version needed to
[rebuild the saved copy](projects.md#rebuild-a-saved-copy). Check the saved
artifacts directly when no rebuild was requested.
