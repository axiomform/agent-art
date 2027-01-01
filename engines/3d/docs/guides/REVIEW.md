# Scene review

Use the browser to share the scene as you see it, including applied edits
in the tab. To compare two layouts, capture the scene on disk once
**before** editing and again after saving. Keep the camera IDs, lenses,
resolution and display settings stable across both runs.

For a single model, [compare two revisions](SESSIONS.md#read-a-comparison)
or [inspect them side by side](VIEWER.md#follow-a-working-session).

## Capture a scene

### Download what you see

Open the [scene in the viewer](SCENES.md#assemble-a-scene).
In **相机**, select a preset or navigate freely, then use **当前截图** to
download one PNG. **全部截图 · ZIP** renders every preset in order, including
temporary ones. Save a changed pose as a preset to include it in the batch.
Both use the current visibility, lighting and display mode. **截图设置**
lets you change the background or include mount labels. The output excludes
the UI, axes and selection box. Enable **参考画幅** to choose the exact pixel
size. With it off, the browser uses the current viewport size in CSS pixels.

### Capture saved views from the command line

For a reproducible review directory, use `scene capture`. This optional
command uses Node.js 22.14+, Playwright Core and a local WebGL 2 browser
on Windows. Install dependencies once from the checkout root with
`npm ci --prefix engines/3d/viewer` (add `--omit=dev` for capture only). The command
looks for Edge, Chrome and then Playwright's Chromium. Set
`$env:AGENT_ART_BROWSER` to the full path of a Chromium executable to
select a specific installation. Interactive exports work with the shipped
viewer alone.

[Build the dining example](SCENES.md#assemble-a-scene) if needed.
Run the commands from the checkout root in PowerShell 7 using new or
empty output directories. The first capture is a transparent detail.
The second records the entire baseline for comparison.

```powershell
$scene = './Build/3d/Dining/dining.scene.json'
./scripts/agent-art.ps1 3d scene capture $scene -Camera lamp -Width 800 -Height 600 -Background transparent -OutputDirectory Build/3d/Lamp
./scripts/agent-art.ps1 3d scene capture $scene -AllCameras -OutputDirectory Build/3d/Before -Json
```

- Choose an exact camera ID or `-AllCameras`. Omitting both requires
  `view.default_camera`. The dining scene has three cameras and no default.
  The command reads the scene file, including its node visibility,
  independently of any open tab.
- Supply both `-Width` and `-Height` to override `view.reference_size`.
  The fallback is 1920 × 1080. Changing the aspect ratio changes horizontal
  coverage. The vertical lens stays fixed. Each dimension must be 1–8192
  pixels with at most 16,777,216 pixels total.
- Choose `-Mode original` (default), `clay` or `wire`. Use `-Background slate`
  (default), `light`, `black` or `transparent`. As in the viewer, black hides
  the floor. Set `view.floor` to false for a clean cutout.
- Capture resolves each asset once and renders the whole set in a single
  private headless page from those bytes. It does not poll, publish an HTTP
  endpoint or change the live viewer. A running or failed session build
  leaves the last committed revision in use. Check `status` in the result.

Open `ContactSheet.png` for an overview. Use
[Capture.json](../../scripts/viewer/PROTOCOL.md#capture-manifest)
to check the asset revisions, GLB digests, visibility, camera settings and
renderer. Use each record's `file` to locate the PNG. IDs that collide on
disk or contain unsafe characters get distinct filenames. With `-Json`,
the CLI returns the manifest and contact sheet paths, output directory
and camera records.

## Compare scene captures

After [capturing the baseline](#capture-saved-views-from-the-command-line),
change `yaw_deg` on the `dining` group in `Build/3d/Dining/dining.scene.json`.
Save that file and keep the same camera IDs. The next dining build
overwrites this practice edit. For lasting changes made in the viewer,
[transfer the edits to disk](SCENES.md#keep-your-edits) first. Set aside
new or empty output directories for the second capture and report.

```powershell
$scene = './Build/3d/Dining/dining.scene.json'
./scripts/agent-art.ps1 3d scene capture $scene -AllCameras -OutputDirectory Build/3d/After
if ($LASTEXITCODE) { throw 'Check the second capture before comparing.' }
./scripts/agent-art.ps1 3d scene compare Build/3d/Before Build/3d/After -OutputDirectory Build/3d/Review -Json
```

Use two CLI capture directories with their original manifests and PNGs.
The browser's ZIP is for image delivery. Comparison works offline in
PowerShell without Node.js, a browser driver, Blender or the original
scene. It checks PNG dimensions and digests, then pairs views by
case-sensitive ID regardless of order. Read
[Compare.json](../../scripts/viewer/PROTOCOL.md#comparison-manifest)
for both input manifests and each pair's `status`, `changes` and output `file`.

| Status | What to check |
| --- | --- |
| `unchanged` | The PNG bytes match. If you expected a change, check the scene path, visibility and pinned asset revisions. |
| `changed` | The settings match. Inspect the affected views for the intended change in placement or clearance. |
| `settings_changed` | Read `changes`. Match the camera, display and renderer settings before judging the layout. |
| `added` / `removed` | Check for a new, dropped or renamed camera ID. |

Open `Report.html` locally. Each pair shows A on the left and B on the
right. For changed images, expand **滑动对比与差异图** to drag a divider
or highlight visual differences. These controls compare the displayed
images on a common backdrop, scaled down above 4096 pixels on either
axis. Use the original PNGs for full resolution or alpha checks. Tiny
rendering differences can change a digest. Inspect the images before
attributing a change to the layout. Keep the report, JSON and generated
images together when sharing a review.
