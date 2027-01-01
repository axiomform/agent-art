# Creative sessions

A session keeps a model's working files and revision history together.
For a single build, use the [recipe commands](CLI.md#inspect-export-or-preview-a-recipe).
Run these examples in PowerShell 7 from the repository root after
[setup](../../DEVELOPMENT.md#set-up-a-checkout). Blender executes the
recipe's Python code. Only build recipes and imports you trust.

## Continue a creative session

Use one workspace per model. `session new` returns a unique path even when
names match. Without `-Root` the workspace lives under
`%TEMP%/AgentArt/3d/Sessions` and may be cleared. Specify a persistent root
to retain the entire history. Edit the working `model.py` and keep goals,
constraints, decisions and next steps in `Brief.md`. A new session includes
a runnable `build()` template. Alternatively, copy a trusted single-file
recipe with `-Recipe` and choose its zero-argument function with `-Entry`.

Record the returned `session_path` as `$s` and keep using it, including
after saving a copy. Use a location outside disposable build output for
long-term work. The examples use `Build/3d/` for practice. Stop if a command
fails and inspect [session status](#resume-in-a-new-process) before continuing.

For a new piece, start with the template and keep the returned paths.
For an existing recipe, go directly to the [lantern example](#make-a-lantern-with-two-light-colors).

```powershell
$aa = './scripts/agent-art.ps1'
$new = & $aa 3d session new Lamp -Root ./Build/3d/Sessions -Brief 'A small reading lamp' -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$new.ok) { throw $new.error }
$s = $new.session_path
$new.source
$new.brief
& $aa 3d session build $s -Message 'Starting shape'
```

## Make a lantern with two light colors

The standalone [Tidekeeper recipe](../../examples/arcane_lantern.py) builds a
six-sided brass lantern with a floating crystal. `Grip` sits at the top of
the handle. `LightOrigin` marks the crystal center for a host light. The
static GLB contains emissive surfaces. Run from the checkout after setup.

```powershell
$aa = './scripts/agent-art.ps1'
$piece = & $aa 3d session new Tidekeeper -Root ./Build/3d/Sessions -Recipe ./engines/3d/examples/arcane_lantern.py -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$piece.ok) { throw $piece.error }
$s = $piece.session_path
& $aa 3d session build $s -Size 896 -Message 'Blue crystal'
$recipe = [IO.File]::ReadAllText($piece.source)
[IO.File]::WriteAllText($piece.source, $recipe.Replace('WARM = False', 'WARM = True'))
& $aa 3d session build $s -Message 'Amber crystal'
& $aa 3d session compare $s 1 2
```

The recipe switch updates both base color and emission. The `-Variant`
option only replaces base color. Compare the two sheets at the inherited
framing, then use [session save](#save-a-version-and-rebind-host-imports)
to keep either version.

To watch changes as you work, [follow the session](VIEWER.md#follow-a-working-session)
in a single browser tab.

## Resume in a new process

`session list [-Root <directory>]` reads only immediate workspace manifests.
Use the returned `session_path` and brief to identify the work. For a known
path, start with `session status <path> -Json` and read the returned `brief`
and `source` files. Among session commands, only `build` starts Blender.
For a one-off `-BlenderPath` override, repeat it on each build or
[configure this checkout](../../DEVELOPMENT.md#select-blender).

For example, find the practice sessions, choose the correct path and
check the files before editing. Omit `-Root` to search the default
temporary location.

```powershell
$aa = './scripts/agent-art.ps1'
& $aa 3d session list -Root ./Build/3d/Sessions
$s = Read-Host 'Paste the session_path of the working session'
$status = & $aa 3d session status $s -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$status.ok) { throw $status.error }
$status
Get-Content -LiteralPath $status.brief, $status.source
```

| Field | Meaning |
| --- | --- |
| `current` | Baseline for the draft, next parent and default framing. Initially null. |
| `latest` | Highest committed number, unchanged by restore. |
| `dirty` | The source differs from the baseline or has never been built. Editing the brief alone keeps a clean draft clean. |
| `last_attempt` | Build ID, status, frozen input hashes and settings, plus the revision or failure stage and diagnostics. |
| `current_preview`, `artifacts` | Absolute paths for the current successful baseline. They can predate an edit or a failed attempt. |
| `dependencies`, `disk_bytes` | Project binding and drift warnings, and total workspace size. History is never pruned. |

Every session command accepts `-Json`. Standard output contains one object with
`ok`, `command` and command-specific fields. A failed command exits nonzero
with `code` and `error`. A successful status query can describe a failed
build. Check `last_attempt.status` and read `last_attempt.diagnostics` before
editing the draft. A failed build returns no successful artifacts.

## Build, compare and restore

The [crystal sword](../../tests/crystal_sword.py) starts with a narrow guard.
Widen it and change the color in revision 2. Then restore revision 1 and
build with the new color to get revision 3. Compare the parent numbers in
the history. The last two commands save the wide version separately in a
fresh destination and inspect the saved workspace.

```powershell
$aa = './scripts/agent-art.ps1'
$new = & $aa 3d session new CrystalSword -Root ./Build/3d/Sessions -Brief 'Keep the slim blade' `
    -Recipe ./engines/3d/tests/crystal_sword.py -Entry sword -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$new.ok) { throw $new.error }
$s = $new.session_path
& $aa 3d session build $s -Message 'First proportions'
$draft = [IO.File]::ReadAllText($new.source)
[IO.File]::WriteAllText($new.source, $draft.Replace('WIDTH = 0.67', 'WIDTH = 0.737'))
& $aa 3d session build $s -Variant Ice -Message 'Widen the guard and brighten the crystal'
& $aa 3d session compare $s 1 2
& $aa 3d session restore $s 1
& $aa 3d session build $s -Variant Ice -Message 'Original guard with the ice color'
& $aa 3d session history $s
& $aa 3d session save $s -Revision 2 -OutputDirectory ./Build/3d/SelectedSword
& $aa 3d session status ./Build/3d/SelectedSword -Json
```

### Frame the next build

- `session build` freezes both working files and settings, then runs
  `preview -Glb` once. A successful result includes `revision`, `parent`,
  `warnings`, `dirty`, `artifacts` and `log`. Edits made during rendering stay
  in the draft. Rebuilding identical source is allowed.
- The first build uses automatic framing, `standard` and 512 pixels per view.
  Later builds inherit the current revision's layout, size and material.
  Override the size with `-Size` (128–2048) and the material with
  one of `-Variant <key>`, `-Clay` or `-DefaultMaterial`.
  Clay affects only images. Use `-FrameFrom <number>`
  to lock to a different revision or `-Reframe` to fit anew. Switching
  between `-Layout standard` and `-Layout overview` requires `-Reframe`.

### Read a comparison

- `session compare <path> A B` places saved sheets side by side using Windows
  System.Drawing. `Comparison.json` records **B minus A** in metres, mesh
  and GLB counts, materials, rigging, attachments, warnings and source
  equality. Paths inside this report are relative to the workspace.
  Check `framing.comparable` and `framing.reasons` before judging proportions.
  Layouts, view order and sizes must match, all target coordinates, scales
  and spans must agree within absolute or relative tolerance 1e-6, and
  neither model may extend outside the frame.
- In the `-Json` result, `comparison.materials.textures` lists `added`,
  `removed` and `changed` maps. In `Comparison.json`, read `materials.textures`.
  Entries under `changed` have `a` and `b` records with dimensions and a
  SHA-256 digest when available.
  In a comparison, `BaseColor` follows each revision's selected variant.
  Named variant entries describe the recipe's available color maps.
  `hash_source` is `rgba8` for source pixels. If either report predates
  texture digests, both sides use embedded PNG bytes (`glb_png`) without
  running Blender or modifying the snapshots. The `unknown` list identifies
  common maps whose contents cannot be compared, such as unused variants
  absent from old GLBs. PNG encoding differences can affect this fallback.

### Protect a draft when restoring

`session restore <path> N` restores the source and settings while keeping the live
brief and later versions. Use `-Backup` to preserve unbuilt edits under
`backups/` before switching. `session history` shows parents, messages, timestamps,
metrics and warnings, including errors for any damaged snapshots.

Without `-Backup`, restoring over unbuilt source changes fails with
`dirty_draft`. If you see `busy`, wait for the other writer. After an
interruption, check `recovery` on the next build, restore or comparison.
Treat the [committed snapshots](../../scripts/sessions/ARCHITECTURE.md#workspace-format)
as read-only. See [recovery](../../scripts/sessions/ARCHITECTURE.md#recovery)
for an interrupted build or restore.

## Save a version and rebind host imports

`session save` requires a revision and a new destination outside the source.
It verifies a sibling copy before renaming it into place. The new workspace
starts at revision 1 with its own ID, the selected source, brief and unchanged
artifacts. `origin` identifies the original session and revision. Other
versions, the live draft and build logs stay in the source workspace.

To try a host import locally, use `engines/3d/examples/` as the import root. Save
`from arcane_lantern import build` in `Build/3d/light.py`. The session copies
this short recipe and loads the lantern module from the import root.
Choose a fresh destination for the copy.

```powershell
$aa = './scripts/agent-art.ps1'
$art = (Resolve-Path ./engines/3d/examples).Path
$light = & $aa 3d session new Light -ImportRoot $art -Recipe ./Build/3d/light.py -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$light.ok) { throw $light.error }
& $aa 3d session build $light.session_path
$copy = & $aa 3d session save $light.session_path -Revision 1 -OutputDirectory ./Build/3d/SavedLight -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$copy.ok) { throw $copy.error }
& $aa 3d session build $copy.session_path -ImportRoot $art
```

The loader searches the engine, frozen recipe directory and host import
root in that order. Use trusted Python only. Workspace isolation does not
restrict file access. The host binding is local and a successful
`build -ImportRoot` updates it. A saved workspace retains the relative
import position, Git commit and dirty flag when available, and needs an
explicit rebind before rebuilding. Missing Git information is unknown.
External modules, data, local edits and random inputs are outside the
snapshot. Existing versions remain viewable and exportable without the host.
