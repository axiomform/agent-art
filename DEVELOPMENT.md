# agent-art development

## Set up a checkout

Use PowerShell 7. Run [setup](scripts/setup.ps1) in a trusted checkout to
prepare Blender and install a user command and the [agent-art skill](.agents/skills/agent-art/SKILL.md).
On Windows it adds
`~/.local/bin` to the user PATH only when needed. Start a fresh terminal
after a PATH change. The launcher in `~/.local/bin/agent-art.ps1` points at
this checkout. Keep it in place. Use `-Local` for a project pin to leave
the user command, skill and PATH alone. A custom `-BinDirectory` puts the script
in a directory you manage on PATH. Setup refuses to replace a conflicting
launcher. To detach, remove only the generated launcher after inspecting
its target. The bin directory may contain unrelated tools.

Setup links the skill from this checkout into `$CODEX_HOME/skills/agent-art`
(default `~/.codex/skills/agent-art`). The Windows directory junction follows
checkout updates. Use `-NoSkill` to install only the command. Setup leaves
an unrelated skill of the same name untouched. To detach the link, check
its target and remove the junction itself without recursing. In a fresh
Codex conversation, try “Use $agent-art to build a brass lantern. Review
its four views and save a GLB with the source.”

```powershell
./scripts/setup.ps1
agent-art doctor
agent-art doctor -Json
```

To reuse a compatible installation, pass `-BlenderPath <blender.exe>` to
setup. The validated absolute path is saved in this checkout's ignored
`Build/BlenderPath.txt`. Rerun with another path if the executable moves.
Remove this file to return to checkout defaults. Commands accept a one-off
`-BlenderPath` override. Hosts passing `-InstallDirectory` to the Blender
launcher keep their own tool location. Neither mode selects a global engine
in place of a project pin.

```powershell
./scripts/setup.ps1 -Local -BlenderPath 'D:/Tools/Blender/blender.exe'
./scripts/agent-art.ps1 doctor -Json
```

[Doctor](scripts/doctor.ps1) checks the pinned executable, builds the small
session template at 128 pixels per view and verifies the stored snapshot
in a disposable directory. It never downloads tools. Read `ok`, `agentart`,
`blender` and `capabilities` in JSON mode. On failure the exit code is
nonzero and `code` and `error` describe the failure.

### Update an existing installation

If you used the old `agentart` command, run `./scripts/setup.ps1` from the
renamed checkout and verify it with `agent-art doctor`. Change scripted calls
to `agent-art` or [`scripts/agent-art.ps1`](scripts/agent-art.ps1) and use
`$agent-art` in Codex. Setup leaves old entries alone. Check their targets
before retiring the old launcher and skill link.

Keep `agentart` in [Python imports](API.md#build-a-mesh), the doctor JSON
and saved revision metadata. Existing sessions use the same storage paths.

## Verify the engine

Run these commands at the repository root. The [launcher](scripts/blender.ps1)
installs Blender 4.5.18 LTS for Windows x64 under `Build/Tools/Blender/`
after checking the [archive checksum](https://download.blender.org/release/Blender4.5/blender-4.5.18.sha256).
It uses Blender's bundled Python and NumPy. Supply `-BlenderPath` for an
existing installation of the pinned version. A host project can set
`-InstallDirectory` to share its local installation.

```powershell
pwsh -File scripts/setup.ps1 -Local
pwsh -File scripts/verify.ps1
```

[Verification](scripts/verify.ps1) exercises [frames and lofts](tests/test_geometry.py),
[solids](tests/test_primitives.py) and [path construction](tests/test_paths.py).
It compares FBX and PNG bytes from two separate Blender processes under
`Build/Verification/`, including a rigged pulley built with local frames.
The [shader channel tests](tests/test_channels.py) reimport a skinned
plume and a mirrored sweep from FBX, checking corner data, seams, bone
weights and atlas pixels. They rotate the imported tip bone to verify
that the base stays fixed, then read raw GLB texture coordinates and
check all three UV sets after import. The plume FBX and its three PNGs
must match byte for byte with and without a preceding preview and GLB.

The suite [round-trips the standalone examples](tests/test_examples.py) through GLB,
checks the original lantern positions, face order, UVs and both sets of RGBA8 bytes,
[checks diagnostics](tests/test_inspection.py), [renders a test model](tests/test_rendering.py)
and [reads GLBs back](tests/test_glb.py) to check embedded pixels, triangle
corners, normals, UVs, mount transforms and FBX export after GLB. Repeat
after changing the engine. The [FBX exporter](src/agentart/export.py) fixes the
timestamp and object IDs using Blender internals. Recheck those hooks when
upgrading Blender.

The [session tests](tests/test_sessions.ps1) use temporary workspaces and
standalone recipes. The default suite runs without a host project.

## Try the modelling examples

Each standalone recipe returns one mesh. Run these from the checkout to
write four views, a contact sheet, a diagnostic report and a textured GLB.

```powershell
./scripts/agent-art.ps1 preview examples/arcane_lantern.py -Size 896 -Glb -OutputDirectory Build/Examples/Lantern
./scripts/agent-art.ps1 preview examples/watchtower.py -Size 896 -Glb -OutputDirectory Build/Examples/Watchtower
./scripts/agent-art.ps1 preview examples/clockwork_beetle.py -Size 896 -Glb -OutputDirectory Build/Examples/Beetle
./scripts/agent-art.ps1 preview examples/luminous_plume.py -Size 512 -Glb -OutputDirectory Build/Examples/LuminousPlume
./scripts/blender.ps1 -Script examples/luminous_plume.py -ScriptArgs Build/Examples/LuminousPlume
```

- [Tidekeeper](examples/arcane_lantern.py) combines millimetre sections,
  a closed orbit and individually colored crystal facets. See below for the
  warm and cool versions.
- [Sunreach](examples/watchtower.py) reuses four local wall frames,
  extrudes arch stones and repeats beams and gallery rails. The `Beacon`
  mount marks the center of the hanging light.
- [Verdigris](examples/clockwork_beetle.py) uses nested orientations for
  its gears, mirrored legs and shell sections. The `Winder` mount follows
  the yaw of the key.
- [Luminous plume](examples/luminous_plume.py) joins a brass ferrule to a
  curved, emissive loft. The last command writes `LuminousPlume.fbx` with
  two bones plus sibling base color, metallic/smoothness and emission PNGs.
  The preview command writes a static `Model.glb`. Both preserve the
  [optional channels](API.md#optional-shader-channels).

See the [modelling API](API.md#build-a-mesh) for units, profile conventions
and the difference between an open end and a closed path.

## View a finished model

The [agent-art skill](.agents/skills/agent-art/SKILL.md) opens the finished
model in the Codex in-app browser after reviewing the Blender images.
In a terminal, run `view` and open the URL it prints in a WebGL 2 browser.
The original build, export and preview commands stay non-interactive.

```powershell
./scripts/agent-art.ps1 preview examples/arcane_lantern.py -Glb -OutputDirectory Build/Examples/Lantern
./scripts/agent-art.ps1 view Build/Examples/Lantern
./scripts/agent-art.ps1 view Build/Examples/Lantern/Model.glb
```

### Assemble a scene

Run the [dining example](examples/dining/build.ps1) from the checkout root.
It builds four assets and copies the [layout](examples/dining/dining.scene.json)
into `Build/Dining/`. The viewer places four chairs from one model and
attaches a lamp to the table's `TableTop` mount.

```powershell
./examples/dining/build.ps1
./scripts/agent-art.ps1 view ./Build/Dining/dining.scene.json
```

Leave the viewer open. In `Build/Dining/dining.scene.json`, change the
`dining` group's `yaw_deg` and save. All the chairs and the mounted lamp
rotate with the table. The next build copies the layout again, so keep
persistent edits in `examples/dining/`.

- The example opens in **透视** (perspective). In free view, use the degree
  selector on the right to compare lenses. A larger angle brings the camera
  closer and emphasizes depth. Press **P** to switch to **正交** (orthographic)
  for parallel lines and a plan view. Projection is independent of the
  front, side, back and top presets. The same controls work for individual
  models and synchronized comparisons.
- Click an instance or select a group in **场景树** to see its bounds.
  Double-click or choose **聚焦** to frame the selection from the current
  direction. **隔离** shows the selected subtree alone. Press **F** to fit
  all visible objects. The checkboxes control visibility and **重置**
  restores the file's visibility settings. These actions only affect the tab.

For a smaller scene, save this as `Build/Dining/desk.scene.json` alongside
the built models and run `./scripts/agent-art.ps1 view Build/Dining/desk.scene.json`.

```json
{
  "schema_version": 1,
  "name": "Reading table",
  "assets": {
    "table": { "path": "Table" },
    "lamp": { "path": "Lamp" }
  },
  "nodes": [
    { "id": "desk", "asset": "table", "yaw_deg": 30 },
    { "id": "light", "asset": "lamp", "parent": "desk",
      "parent_mount": "TableTop", "position": [0.2, 0, 0] }
  ],
  "view": { "projection": "perspective", "fov_deg": 45, "lighting": "warm", "floor": false }
}
```

- Use a `*.scene.json` file with `schema_version` 1, an optional display
  `name`, an `assets` object and a `nodes` array. Each asset `path` points to
  a self-contained GLB, a successful build directory or a session under
  the scene directory. Use relative paths without links or junctions.
  Set an asset's `revision` to pin a session to a positive revision number.
  Otherwise the viewer follows that session's current committed revision,
  including restores. A scene can follow multiple sessions independently.
- Give each node a unique `id` and optionally a display `name`. Reference
  an `asset` key to place an instance, or omit it to group other nodes.
  `parent` refers to a node ID in any order. A `parent_mount` uses the
  named GLB node's position and orientation within that parent's model.
  Set `"visible": false` to hide a node and its children.
- Transforms are local to the parent or mount. The defaults are `position`
  `[0, 0, 0]` in metres, `yaw_deg` 0 and uniform `scale` 1 (must be positive).
  For full rotation use `"rotation_deg": [8, 30, -5]` in place of `yaw_deg`.
  Components are X, Y, Z degrees in intrinsic YXZ order. For example,
  `[0, 30, 0]` matches `"yaw_deg": 30`. Use `"scale": [1.2, 0.85, 1.4]`
  for independent positive X, Y and Z factors. Scale acts before rotation.
  As in [recipe frames](API.md#frames-and-repetition), +Y is up and positive
  yaw turns +Z toward +X. The viewer preserves model origins. For furniture,
  place the origin at the base so Y = 0 rests on the room floor.
- The optional `view` object supports `lighting` (`studio`, `warm` or `cool`),
  `floor` (the studio grid, off by default), `projection` (`orthographic`
  by default or `perspective`) and `fov_deg` (vertical field of view in
  degrees, 15–100 inclusive, default 45).

The visible tab checks for edits every 1.5 seconds. The server reads the
layout and session indexes by digest. Changes to standalone GLBs and
export files are detected by file size and modification time. The page
reuses unchanged GLBs and assembles the next layout before replacing the
previous one. A failed edit leaves the last working layout visible.
Correct the file to resume. Repeating `view` reuses the live listener
for that scene and viewer build, and reports file validation errors.

Layout edits preserve the camera, selection and visibility overrides for
surviving node IDs. Editing a view setting in the file updates that
setting in the page. Isolation ends when a new layout is loaded. The
camera also survives a same-tab reload when session storage is enabled.
Only the resolved manifest, status and registered asset snapshots are
served alongside the UI. During a transition the previous layout's GLBs
remain available for requests already in flight.

### Edit a layout

Open **编辑** in a scene tab. Pick an object in the viewport or choose any
node, including groups and mounted children, in the dropdown. Close the
panel to resume browsing with the changes still visible. Exit isolation
before editing. A locked camera stays locked while handles are active.

- Drag the handles to move (**W**), rotate (**E**) or scale (**R**).
  Choose world or local axes for movement and rotation. Scaling always
  uses local axes. The snap menu sets increments in metres, degrees or
  scale factors for the active tool. **Esc** cancels a drag.
- For precise edits, enter the local values relative to the parent or
  mount and press **应用参数**. **还原节点** restores that node's file
  transform. Undo with **Ctrl+Z**, redo with **Ctrl+Shift+Z** or **Ctrl+Y**.
  Each completed drag or applied form is one edit. **全部还原** discards
  the entire draft, including undo history.
- **导出布局变更** downloads `layout.patch.json`. Export before reloading or
  closing the tab. The patch contains the original file's `source_sha256`,
  `schema_version` 1 and a `changes` array. Each entry contains a case-sensitive
  node `id` and only the changed transform fields. Camera, visibility,
  selection, isolation and measurement tools do not change the layout.

For a generated map, use the changes to update the generator or its
source data. The next build can overwrite a generated scene, including
the [dining example](examples/dining/build.ps1). For a hand-authored
scene, apply the patch to the exact file used to make it.

```powershell
$scene = './Build/Dining/dining.scene.json'
$patch = Join-Path $HOME 'Downloads/layout.patch.json'
./scripts/agent-art.ps1 scene apply $scene -Patch $patch -Json
./scripts/agent-art.ps1 scene validate $scene -Json
```

`scene apply` validates the patch and the resulting scene, rechecks the
SHA-256 of the source bytes and atomically replaces the scene with
reformatted JSON. Even a whitespace edit changes the digest. A stale
patch returns `scene_changed` and leaves the file untouched. Reconcile
changes with the current source before creating a new patch.

Asset rebuilds retain applied local edits. If the layout changes on disk
while edits are pending, the tab pauses synchronization until you apply
or reset any numeric input and resolve conflicting edits. Export your
draft before discarding local changes to load a conflicting version.
When the file includes all edited poses, the tab resumes automatically.
Interactive screenshots include applied edits. CLI captures use the
scene on disk.

### Measure a scene

Open **测量** and pick a visible model surface with **取坐标**. Use
**两点测距** for the straight-line distance, horizontal XZ distance and
signed height difference (B minus A), or **半径圆** for a horizontal ring
through a chosen centre height. **世界网格** draws an additional grid at
Y = 0 with 0.5, 1, 5 or 10 metre spacing. It covers up to 2048 cells per
axis around the layout and is independent of the studio floor.

**复制坐标** copies a world point in scene coordinates. **复制标记 JSON**
copies a finished circle or distance. To keep a measurement across
reloads, add it to the optional top-level `guides` array in the source.
Use unique IDs, optional display names, positive radii and distinct
distance endpoints. The following fragment shows both guide types.

```json
{
  "guides": [
    { "id": "reach", "name": "Range", "type": "circle", "center": [0, 0, -2.5], "radius": 6 },
    { "id": "gap", "type": "distance", "from": [0, 0, -2.5], "to": [0, 0.4, 2.5] }
  ]
}
```

Guides stay at world coordinates as objects move. Toggle file guides
independently of the current measurement. Picking, framing, scene
statistics and screenshots exclude guides, the metric grid and handles.

### Review a scene from named cameras

Try the [dining scene](examples/dining/dining.scene.json) after building it.
Check the layout and its assets, list the camera IDs, then open the lamp
close-up. The first two commands run without starting a viewer.

```powershell
$scene = './Build/Dining/dining.scene.json'
./scripts/agent-art.ps1 scene validate $scene -Json
./scripts/agent-art.ps1 scene cameras $scene -Json
./scripts/agent-art.ps1 view $scene -Camera lamp
```

Open **相机** and choose **餐桌** (`table`) to check the chairs or **平面图**
(`plan`) to look straight down. Use **锁定相机** to hold the view while
selecting objects or editing the layout. Unlock it to experiment with
the lens or camera position. **恢复** returns to the chosen preset.

To give the smaller desk scene above a close-up and a plan view, replace
its `view` object with the following.

```json
{
  "projection": "perspective",
  "fov_deg": 40,
  "reference_size": [1600, 1200],
  "default_camera": "desk",
  "cameras": [
    { "id": "desk", "name": "Reading table", "target": [0, 0.7, 0],
      "yaw_deg": 30, "pitch_deg": 25, "distance": 2.5 },
    { "id": "plan", "position": [0, 4, 0], "target": [0, 0, 0],
      "projection": "orthographic", "ortho_height": 2 }
  ]
}
```

- Give each camera a unique, case-sensitive `id` and an optional display
  `name`. Set `default_camera` to an ID for the initial view. Without one
  the viewer fits the scene. `-Camera` selects a specific ID for the link.
- Use world coordinates in metres. Supply a `target` and either a distinct
  `position` or all three of `yaw_deg`, `pitch_deg` and `distance`. Yaw 0
  looks along +Z, yaw 90 along +X. Pitch ranges from −90° (straight up)
  to 90° (straight down), with 0° horizontal. Distance is the positive
  length from camera to target along the viewing axis.
- A preset inherits `view.projection` unless it sets its own. Perspective
  cameras may override `view.fov_deg`. Adjusting this angle in a preset
  keeps the camera in place. Orthographic cameras require `ortho_height`,
  the positive vertical span in metres. Use only the matching lens field.
- Optional `reference_size` takes two positive integers, width and height.
  The viewer scales this frame to fit the window, adding margins to preserve
  its aspect ratio. Enable **参考画幅** to set a custom size in the tab
  (initially 1920 × 1080 if omitted). Disable it to use the whole viewport.

After editing the numbers, choose **应用参数**. Use **另存视角** to keep
the current camera in the tab and **更新** to revise a temporary preset.
**复制 JSON** copies the current pose. **导出全部** saves all presets with
their resolved lenses and the enabled frame. **导入** accepts this JSON,
a single preset, a list, or the output of `scene cameras -Json`. Imported
views are temporary. Conflicting IDs get a numeric suffix.

Same-tab reloads recover the last view and temporary cameras when browser
storage is available. An explicit `-Camera` link takes priority. Editing
the active preset in the file updates the camera if it is locked or still
at the preset. Otherwise use **恢复** to apply the change. Removing the
active preset preserves the pose and unlocks navigation. For a shared
view, add the preset to `view.cameras` in the source layout or generator.
The browser leaves project files unchanged.

### Capture a scene

In **相机**, select a preset or navigate freely, then use **当前截图** to
download one PNG. **全部截图 · ZIP** renders every preset in order, including
temporary ones. Save a changed pose as a preset to include it in the batch.
Both use the current visibility, lighting and display mode. **截图设置**
lets you change the background or include mount labels. The output excludes
the UI, axes and selection box. Enable **参考画幅** to choose the exact pixel
size. With it off, the browser uses the current viewport size in CSS pixels.

For a reproducible review directory, use `scene capture`. This optional
command uses Node.js 22.14+, Playwright Core and a local WebGL 2 browser
on Windows. Install dependencies once from the checkout root with
`npm ci --prefix viewer` (add `--omit=dev` for capture only). The command
looks for Edge, Chrome and then Playwright's Chromium. Set
`$env:AGENT_ART_BROWSER` to the full path of a Chromium executable to
select a specific installation. Interactive exports work with the shipped
viewer alone.

After building the [dining example](examples/dining/build.ps1), run the
following from the checkout root. Use new or empty output directories to
keep earlier reviews intact.

```powershell
$scene = './Build/Dining/dining.scene.json'
./scripts/agent-art.ps1 scene capture $scene -Camera lamp -Width 800 -Height 600 -Background transparent -OutputDirectory Build/Lamp
./scripts/agent-art.ps1 scene capture $scene -AllCameras -OutputDirectory Build/Before -Json
```

- Choose an exact camera ID or `-AllCameras`. Omitting both selects
  `view.default_camera` when defined. The command reads the scene file,
  including its node visibility, independently of any open tab.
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

Open `ContactSheet.png` for an overview. `Capture.json` records the scene
digest, asset revisions and GLB digests, renderer, viewer build, display
settings, explicitly hidden nodes and resolved world-space cameras. Use each record's `file` to
locate the individual PNG. IDs that collide on disk or contain unsafe
characters get distinct filenames. With `-Json`, the CLI returns the
manifest and contact sheet paths, output directory and camera records.

### Compare scene captures

For example, rotate the dining group or move a chair in the layout above.
Keep the same camera IDs and capture the edited scene in a second directory.

```powershell
./scripts/agent-art.ps1 scene capture $scene -AllCameras -OutputDirectory Build/After
./scripts/agent-art.ps1 scene compare Build/Before Build/After -OutputDirectory Build/Review -Json
```

Use two CLI capture directories with their original manifests and PNGs.
The browser's ZIP is for image delivery. Comparison works offline in
PowerShell without Node.js, a browser driver, Blender or the original
scene. It checks PNG dimensions and digests, then pairs views by
case-sensitive ID regardless of order. `Compare.json` includes the input
manifests and each comparison's `status`, `changes` and output `file`.

| Status | Meaning |
|---|---|
| `unchanged` | Matching settings and identical PNG bytes |
| `changed` | Matching settings and different PNG bytes |
| `settings_changed` | Camera, lens, resolution, background, floor, mode, lighting, renderer or viewer build changed |
| `added` / `removed` | The ID appears in only one capture |

Open `Report.html` locally. Each pair shows A on the left and B on the
right. For changed images, expand **滑动对比与差异图** to drag a divider
or highlight visual differences. These controls compare the displayed
images on a common backdrop, scaled down above 4096 pixels on either
axis. Use the original PNGs for full resolution or alpha checks. Tiny
rendering differences can change a digest. Inspect the images before
attributing a change to the layout. Keep the report, JSON and generated
images together when sharing a review.

### Follow a working session

Start the viewer once after the first successful build. Open the URL in
the Codex browser and keep that tab while editing `$s/model.py`.

```powershell
$viewer = & ./scripts/agent-art.ps1 view $s -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$viewer.ok) { throw $viewer.error }
$viewer.url
# After editing the recipe, publish another revision in the same workspace.
./scripts/agent-art.ps1 session build $s -Message 'Adjust proportions'
```

- **实时** follows the atomically published `current` revision, including
  restores. The visible page checks every 1.5 seconds and refreshes on
  returning to the tab. Failed builds leave the last good model visible.
  Repeating `view $s` reuses the URL and process while the listener is
  available. Keep using the working session after `session save`. Each
  delivery copy starts an independent history.
- Pick a historical revision to pause following. **跟随** returns to the
  current revision. No browser action writes to the workspace. **对比**
  starts with the selected version and its parent when available. Choose
  any two versions. A stays fixed while B follows builds, unless a restore
  makes them identical. Both panels use one camera and world scale.
  **对比详情** shows B minus A and compares the selected texture digests.
  Older reports without digests show unknown changes. Use `session compare`
  for the full report and its GLB fallback.
- Model changes preserve pan, orbit, zoom, projection scale, lighting,
  background and display mode. The camera also survives a same-tab reload
  when session storage is enabled. Press **F** to reframe both models.
  **挂点** toggles mesh attachment labels. **详情** includes warnings.
  **四视图** opens the Blender sheet for each selected version.
- Use `agent-art view $s -Revision 1` to serve only one pinned snapshot.
  Export directories and standalone GLBs are also static snapshots.
  A build directory needs a successful v2 report declaring `Model.glb`.
  A standalone, self-contained GLB can be viewed without a report.
- Drag to orbit, right-drag to pan and scroll to zoom. Press **F** to fit
  the current angle. The standard views follow the recipe axes. Choose
  materials, clay or wireframe and change the light or background. The
  footer lists triangles and width × height × depth. Rigged agent-art
  exports are static. Use **四视图** to check the original Blender sheet
  when present. Browser lighting can differ from Blender or the game.
- The [viewer process](scripts/viewer/server.ps1) serves the UI, summary,
  GLB and optional sheet on a random loopback port under a unique path.
  Live links also expose committed revision numbers, messages and times.
  The browser requests resources by revision so an intervening build
  cannot mix versions. The live session server checks snapshots on load
  and holds at most two sets of model bytes. No Blender, Node.js,
  external assets or recipe execution are needed to view an export.
  JSON includes `url`, `name`, `revision`, `live`, `process_id` and `idle_seconds`.
  A temporary receipt under `%TEMP%/AgentArt/Viewers` locates a live
  listener for the same session, checkout and viewer build.
  A live tab keeps the process alive. Ten minutes without requests
  ends the process. Reopen with `view` if the link has expired.

### Develop the viewer

The static [HTML](viewer/index.html) and [CSS](viewer/style.css) are served
directly. After changes to [TypeScript](viewer/src/main.ts) or dependencies,
rebuild the checked-in `viewer/dist/viewer.js.gz` bundle with Node.js 22.14+
and open a new viewer URL. The bundle includes Three.js, fflate and their MIT licenses.

```powershell
Push-Location viewer
npm ci
npm test
npm run build
Pop-Location
pwsh -File tests/test_viewer.ps1
pwsh -File tests/test_capture.ps1
```

The Node tests exercise projection, framing, picking, transforms, edit
history, measurements, camera persistence, resource reuse and out-of-order loads.
The [CLI tests](tests/test_viewer.ps1) exercise real builds, live scenes
with multiple sessions, failures, restores, URL reuse, expiry and HTTP route isolation
as part of `scripts/verify.ps1`.
The optional [capture tests](tests/test_capture.ps1) use a generated GLB
and a real headless browser. They also [drag a handle, measure the model
and apply an exported patch](viewer/tests/editor.browser.mjs). Run `pwsh -File scripts/verify.ps1 -Capture`
to include them in the full suite.

## Continue a creative session

Use one workspace per model. `session new` returns a unique path even when
names match. Without `-Root` the workspace lives under
`%TEMP%/AgentArt/Sessions` and may be cleared. Specify a persistent root
to retain the entire history. Edit the working `model.py` and keep goals,
constraints, decisions and next steps in `Brief.md`. A new session includes
a runnable `build()` template. Alternatively, copy a trusted single-file
recipe with `-Recipe` and choose its zero-argument function with `-Entry`.

This example uses the [crystal sword](tests/crystal_sword.py) to keep the
first guard and the second color. Run it from the repository root using a
fresh save destination.

```powershell
$aa = './scripts/agent-art.ps1'
$new = & $aa session new CrystalSword -Root ./Build/Sessions -Brief 'Keep the slim blade' `
    -Recipe ./tests/crystal_sword.py -Entry sword -Json | ConvertFrom-Json
$s = $new.session_path
& $aa session build $s -Message 'First proportions'
$draft = [IO.File]::ReadAllText($new.source)
[IO.File]::WriteAllText($new.source, $draft.Replace('WIDTH = 0.67', 'WIDTH = 0.737'))
& $aa session build $s -Variant Ice -Message 'Widen the guard and brighten the crystal'
& $aa session compare $s 1 2
& $aa session restore $s 1
& $aa session build $s -Variant Ice -Message 'Original guard with the ice color'
& $aa session history $s
& $aa session save $s -Revision 2 -OutputDirectory ./Build/SelectedSword
& $aa session status ./Build/SelectedSword -Json
```

### Make a lantern with two light colors

The standalone [Tidekeeper recipe](examples/arcane_lantern.py) builds a
six-sided brass lantern with a floating crystal. `Grip` sits at the top of
the handle. `LightOrigin` marks the crystal center for a host light. The
static GLB contains emissive surfaces. Run from the checkout after setup.

```powershell
$piece = agent-art session new Tidekeeper -Root ./Build/Sessions -Recipe ./examples/arcane_lantern.py -Json | ConvertFrom-Json
if (!$piece.ok) { throw $piece.error }
$s = $piece.session_path
agent-art session build $s -Size 896 -Message 'Blue crystal'
$recipe = [IO.File]::ReadAllText($piece.source)
[IO.File]::WriteAllText($piece.source, $recipe.Replace('WARM = False', 'WARM = True'))
agent-art session build $s -Message 'Amber crystal'
agent-art session compare $s 1 2
```

The recipe switch updates both base color and emission. The `-Variant`
option only replaces base color. Compare the two sheets at the inherited
framing, then use `session save` to keep either version.

### Resume in a new process

`session list [-Root <directory>]` reads only immediate workspace manifests.
Use the returned `session_path` and brief to identify the work. For a known
path, start with `session status <path> -Json` and read the returned `brief`
and `source` files. Only `build` starts Blender. Use `-BlenderPath` on each
build for a non-default installation. Other commands never run a recipe.

| Field | Meaning |
| --- | --- |
| `current` | Baseline for the draft, next parent and default framing. Initially null. |
| `latest` | Highest committed number, unchanged by restore. |
| `dirty` | The source differs from the baseline or has never been built. Editing the brief alone keeps a clean draft clean. |
| `last_attempt` | Build ID, status, frozen input hashes and settings, plus the revision or failure stage and diagnostics. |
| `current_preview`, `artifacts` | Absolute paths for the current successful baseline. They can predate an edit or a failed attempt. |
| `dependencies`, `disk_bytes` | Project binding and drift warnings, and total workspace size. History is never pruned. |

Every command accepts `-Json`. Standard output contains one object with
`ok`, `command` and command-specific fields. A failed command exits nonzero
with `code` and `error`. A successful status query can describe a failed
build. Check `last_attempt.status` and read `last_attempt.diagnostics` before
editing the draft. A failed build returns no successful artifacts.

### Build, compare and restore

- `build` freezes the two working files and settings, then uses the combined
  `preview -Glb` path once. A successful result includes `revision`, `parent`,
  `warnings`, `dirty`, `artifacts` and `log`. Edits made during rendering stay
  in the draft. Rebuilding identical source is allowed.
- The first build uses automatic framing, `standard` and 512 pixels per view.
  Later builds inherit the current revision's layout, size and material.
  Override with `-Size` (128–2048) and one of `-Variant <key>`, `-Clay` or
  `-DefaultMaterial`. Clay affects only images. Use `-FrameFrom <number>`
  to lock to a different revision or `-Reframe` to fit anew. Switching
  layouts requires `-Reframe`.
- `compare <path> A B` places saved sheets side by side using Windows
  System.Drawing. `Comparison.json` records **B minus A** in metres, mesh
  and GLB counts, materials, rigging, attachments, warnings and source
  equality. Paths inside this report are relative to the workspace.
  Check `framing.comparable` and `framing.reasons` before judging proportions.
  Layouts, view order and sizes must match, all target coordinates, scales
  and spans must agree within absolute or relative tolerance 1e-6, and
  neither model may extend outside the frame.
- `comparison.materials.textures` lists `added`, `removed` and `changed` maps.
  Entries under `changed` have `a` and `b` records with dimensions and a
  SHA-256 digest when available.
  In a comparison, `BaseColor` follows each revision's selected variant.
  Named variant entries describe the recipe's available color maps.
  `hash_source` is `rgba8` for source pixels. If either report predates
  texture digests, both sides use embedded PNG bytes (`glb_png`) without
  running Blender or modifying the snapshots. The `unknown` list identifies
  common maps whose contents cannot be compared, such as unused variants
  absent from old GLBs. PNG encoding differences can affect this fallback.
- `restore <path> N` restores the source and settings while keeping the live
  brief and later versions. Use `-Backup` to preserve unbuilt edits under
  `backups/` before switching. `history` shows parents, messages, timestamps,
  metrics and warnings, including errors for any damaged snapshots.

### Save a version and rebind host imports

`save` requires a revision and a new destination outside the source.
It verifies a sibling copy before renaming it into place. The new workspace
starts at revision 1 with its own ID, the selected source, brief and unchanged
artifacts. `origin` identifies the original session and revision. Other
versions, the live draft and build logs stay in the source workspace.

To try a host import locally, use `examples/` as the import root. Save
`from arcane_lantern import build` in `Build/light.py`. The session copies
this short recipe and loads the lantern module from the import root.

```powershell
$aa = './scripts/agent-art.ps1'
$art = (Resolve-Path ./examples).Path
$light = & $aa session new Light -ImportRoot $art -Recipe ./Build/light.py -Json | ConvertFrom-Json
& $aa session build $light.session_path
& $aa session save $light.session_path -Revision 1 -OutputDirectory ./Build/SavedLight
& $aa session build ./Build/SavedLight -ImportRoot $art
```

The loader searches the engine, frozen recipe directory and host import
root in that order. Use trusted Python only. Workspace isolation does not
restrict file access. The host binding is local and a successful
`build -ImportRoot` updates it. A saved workspace retains the relative
import position, Git commit and dirty flag when available, and needs an
explicit rebind before rebuilding. Missing Git information is unknown.
External modules, data, local edits and random inputs are outside the
snapshot. Existing versions remain viewable and exportable without the host.

### Workspace format and recovery

[Session storage](scripts/sessions/storage.ps1) uses a schema 1 `Session.json`
index. Each committed number selects `revisions/0001/` or its numbered
equivalent and pins the SHA-256 of its schema 1 `Revision.json`. This manifest
records the parent, UTC timestamp, message, settings, environment and hashes
of `model.py`, `Brief.md`, the [v2 report](API.md#export-a-glb), `Model.glb`,
`Preview.png` and the four PNGs listed by `preview.views`. Treat these files
as read-only. Rigged GLBs are static bind-pose snapshots.

Build attempts keep inputs, logs and diagnostics under `attempts/<id>/`.
Only a successful, verified snapshot is moved into `revisions/` and published
by atomic index replacement. Writers acquire an exclusive workspace lock.
On `busy`, wait for the other writer. Readers can still access committed
versions. The next writer reports `recovery` after isolating unpublished
directories or reconciling an interrupted restore against the draft hash.
Comparisons are disposable and can be regenerated under `comparisons/`.

## Inspect, export or preview a recipe

Use the [command script](scripts/agent-art.ps1) to run a trusted Python
recipe in background Blender. The default entry is a zero-argument
`build()` returning a [Model](API.md#inspect-a-model). Select another
function with `-Entry`. The [loader](src/agentart/recipe.py) runs the
recipe as a module, so put publication code behind an
`if __name__ == "__main__":` guard.

```powershell
./scripts/agent-art.ps1 inspect tests/build.py -Entry hinge
./scripts/agent-art.ps1 export tests/build.py -Entry post -Format glb
./scripts/agent-art.ps1 preview tests/build.py -Entry post -Glb
./scripts/agent-art.ps1 preview tests/build.py -Entry arm
./scripts/agent-art.ps1 preview tests/test_rendering.py -OutputDirectory Build/Color
./scripts/agent-art.ps1 preview tests/test_rendering.py -OutputDirectory Build/Clay `
    -Clay -FrameFrom Build/Color/Report.json
```

All commands write `Report.json` and print the paths of their outputs.

| Command | Additional files | Default directory |
| --- | --- | --- |
| `inspect` | None | `Build/Inspect/<recipe>` |
| `export -Format glb` | `Model.glb` | `Build/Export/<recipe>` |
| `preview` | `Preview.png` and four transparent views | `Build/Preview/<recipe>` |
| `preview -Glb` | The same five images and `Model.glb` | `Build/Preview/<recipe>` |

The combined command constructs and inspects the model once. GLB is
the default and only CLI export format. See [GLB snapshots](API.md#export-a-glb)
for the rigging limits. `-Variant` applies to both the GLB and the images.
Blender 4.5.18 may warn about multiple texture samplers when it combines
metallic and roughness. Both inputs share one image and sampler here.
The [GLB test](tests/test_glb.py) checks both channels after export.

The default directory name includes the entry for functions other than
`build`. Use separate `-OutputDirectory` values to keep previous runs.
Check the exit code and the report's `artifacts` before opening files.
A failed inspection writes diagnostics without replacing the previous
images or GLB. Older files may remain when requesting fewer outputs.

| Option | Use |
| --- | --- |
| `-Size 512` | Set the width and height of each view in pixels. |
| `-Layout overview` | Render a top view and three elevated views for terrain or maps. |
| `-Variant BlueBaseColor` | Use a key from `model.variants` as the color map. |
| `-Clay` | Render matte clay images. Omit `-Variant` in this mode. The GLB retains its colors. |
| `-FrameFrom <Report.json>` | Lock the framing to a previous preview of the same layout. |
| `-ImportRoot <directory>` | Add the host's Python import root after the recipe directory. |
| `-BlenderPath <executable>` | Use an existing installation of the pinned version. |

For a one-off preview of the [host import example](#save-a-version-and-rebind-host-imports),
pass the same import root directly to `preview`. If a builder requires project
data, supply it inside the recipe's zero-argument `build()` function.

```powershell
./scripts/agent-art.ps1 preview Build/light.py -ImportRoot ./examples -Glb
```

See the [preview API](API.md#preview-a-model) for view directions, units
and model ownership.

## Run a recipe

Use the [Python API](API.md) in a script. The launcher resolves the pinned
executable without arguments. With `-Script`, it runs the entry point in
background mode. For example, run the bundled recipes with an output
directory as the first argument.

```powershell
$output = [IO.Directory]::CreateDirectory("$PWD/Build/Models").FullName
./scripts/blender.ps1 -Script tests/build.py -ScriptArgs $output
```
