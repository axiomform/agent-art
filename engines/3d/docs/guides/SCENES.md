# Scene layouts

Use a scene to place multiple instances of an asset, attach objects and
check their scale together. Keep the `*.scene.json` file and its relative
assets together when moving the scene. To inspect an existing layout,
[validate it and open a named camera](#review-a-scene-from-named-cameras).
For a before-and-after review, [capture a baseline](REVIEW.md#capture-a-scene)
before changing the layout or rebuilding shared models.

## Assemble a scene

Run the [dining example](../../examples/dining/build.ps1) in PowerShell 7 from the
checkout root after [setup](../../DEVELOPMENT.md#set-up-a-checkout).
It builds four assets and copies the [layout](../../examples/dining/dining.scene.json)
into `Build/3d/Dining/`. The viewer places four chairs from one model and
attaches a lamp to the table's `TableTop` mount.

```powershell
./engines/3d/examples/dining/build.ps1
./scripts/agent-art.ps1 3d view ./Build/3d/Dining/dining.scene.json
```

Open the printed URL. Experiment with the `dining` group's `yaw_deg` in
`Build/3d/Dining/dining.scene.json` and save. All the chairs and the mounted
lamp rotate with the table. **The next build overwrites this copy.**
Keep lasting edits in [the source layout](../../examples/dining/dining.scene.json).
Rebuild to see them in `Build/3d/Dining/`.

Use [the viewer controls](VIEWER.md#inspect-shape-and-scale) to select
the east chair (**东椅**) in **场景树**, fit it in the viewport and inspect its
clearance. Edit the `east` node to move only that chair. Rebuild the
`Chair` asset to change the shape of all four.

### Write a small layout

For a smaller scene, save this as `Build/3d/Dining/desk.scene.json` alongside
the built models and run `./scripts/agent-art.ps1 3d view Build/3d/Dining/desk.scene.json`.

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

- Define each model once in [assets](../../scripts/viewer/PROTOCOL.md#assets).
  Use relative paths under the layout directory without symlinks or junctions.
  Each points to a self-contained GLB, a successful GLB build directory or
  a built session. Set `revision` on a session asset to pin a version.
  Unpinned sessions track their own current versions, including restores.
- Give each [node](../../scripts/viewer/PROTOCOL.md#nodes-and-transforms)
  a unique `id`. Use `asset` to place a model or omit it to group children.
  In this example, `parent_mount` makes the lamp follow the table's
  `TableTop` mount. Its offset is 20 cm along the mount's local X axis.
  Set `"visible": false` to hide a node and its descendants.
- Enter positions in metres relative to the parent or mount. The viewer
  preserves model origins. For furniture, put the origin at the base to
  rest on the floor at Y = 0. As in [recipe frames](../../API.md#frames-and-repetition),
  +Y is up and positive yaw turns +Z toward +X. Scene angles use degrees.
  Replace `"yaw_deg": 30` with `"rotation_deg": [8, 30, -5]` to tilt the desk.
  Use `"scale": [1.2, 0.85, 1.4]` for independent X, Y and Z factors.
- Use `view` to set lighting, floor, projection and lens. Add
  [named cameras](#review-a-scene-from-named-cameras) for repeatable views.
  See the [scene file contract](../../scripts/viewer/PROTOCOL.md#scene-file)
  for all fields and defaults.

### Follow changes on disk

The visible tab checks for edits every 1.5 seconds. If the viewer cannot
load an edit, the last working layout stays visible. Check the file with
`scene validate` and correct it to resume. Repeating `view` for the scene
checks the files and reuses the [live viewer](VIEWER.md#reopen-a-preview)
when available.

Layout edits preserve the camera, selection and visibility overrides for
surviving node IDs. Editing a view setting in the file updates that
setting in the page. Isolation ends when a new layout is loaded. The
camera also survives a same-tab reload when session storage is enabled.

## Edit a layout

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
  closing the tab. Check the [layout patch](../../scripts/viewer/PROTOCOL.md#layout-patch)
  for the intended node IDs and local transforms. Camera, visibility,
  selection, isolation and measurements stay out of the patch.

### Keep your edits

| Source | Where to make the change |
| --- | --- |
| Hand-authored scene | Apply the patch to the exact file used to make it. |
| Copied layout such as the dining room | Transfer the edits by node ID to the maintained source, then rebuild. |
| Generated map | Transfer the edits to the generator or its inputs, then regenerate. |

For a hands-on example, open the [small desk layout](#write-a-small-layout),
move its lamp, export the patch and check its download path. The commands
below rewrite that hand-authored file. Keep a copy outside `Build/3d/` if
you plan to clear the build directory.

```powershell
$scene = './Build/3d/Dining/desk.scene.json'
$patch = Join-Path $HOME 'Downloads/layout.patch.json'
./scripts/agent-art.ps1 3d scene apply $scene -Patch $patch -Json
if ($LASTEXITCODE) { throw 'Review the layout patch error before proceeding.' }
./scripts/agent-art.ps1 3d scene validate $scene -Json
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
[Interactive screenshots](REVIEW.md#capture-a-scene) include applied edits.
CLI captures read the scene on disk.

## Measure a scene

Open **测量** and pick a visible model surface with **取坐标**. Use
**两点测距** for the straight-line distance, horizontal XZ distance and
signed height difference (B minus A), or **半径圆** for a horizontal ring
through a chosen centre height. **世界网格** draws an additional grid at
Y = 0 with 0.5, 1, 5 or 10 metre spacing. It covers up to 2048 cells per
axis around the layout and is independent of the studio floor.

**复制坐标** copies a world point in scene coordinates. **复制标记 JSON**
copies a finished circle or distance. To keep a measurement across
reloads, add it to the optional top-level [guides](../../scripts/viewer/PROTOCOL.md#guides) array in the source.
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

## Review a scene from named cameras

Try the [dining scene](../../examples/dining/dining.scene.json) after [building it](#assemble-a-scene).
Check the layout and its assets, list the camera IDs, then open the lamp
close-up. The first two commands run without starting a viewer.

```powershell
$scene = './Build/3d/Dining/dining.scene.json'
./scripts/agent-art.ps1 3d scene validate $scene -Json
./scripts/agent-art.ps1 3d scene cameras $scene -Json
./scripts/agent-art.ps1 3d view $scene -Camera lamp
```

`scene validate` checks the layout structure, asset paths and GLB headers.
Check `status` as well as `ok`. A session asset can still show a previous
revision during a build or after a failure. Open the printed URL or
[capture the scene](REVIEW.md#capture-a-scene) to check the actual mounts.
The browser resolves `parent_mount` when assembling the scene. If the lamp
fails to attach, check the spelling and uniqueness of `TableTop` in the
parent model.

Open **相机** and choose **餐桌** (`table`) to check the chairs or **平面图**
(`plan`) to look straight down. Use **锁定相机** to hold the view while
selecting objects or editing the layout. Unlock it to experiment with
the lens or camera position. Adjusting a perspective preset's field of
view keeps its camera in place. In [free view](VIEWER.md#inspect-shape-and-scale)
the lens control also adjusts the distance. **恢复** returns to the preset.

To give the [small desk layout](#write-a-small-layout) a close-up and a plan view, replace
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

A `-Camera` link opens the requested ID. Otherwise the initial view uses
`default_camera` when present or fits the scene. Choose a unique ID for
each camera. In the desk preset, the camera aims at a target from a given
yaw, pitch and distance. The plan preset uses a fixed world position and
an orthographic span of two metres. Check [lens and pose conventions](../../scripts/viewer/PROTOCOL.md#view-and-cameras)
before changing projections.

The viewer scales `reference_size` to fit the window, adding margins to
preserve its aspect ratio. Enable **参考画幅** to set a custom size in the
tab (initially 1920 × 1080 if omitted). Disable it to use the whole
viewport.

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

For a reproducible comparison, [capture the saved cameras](REVIEW.md#capture-a-scene)
before the next edit.
