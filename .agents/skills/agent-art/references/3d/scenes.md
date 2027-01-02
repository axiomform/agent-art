# Assemble and edit a scene

## Locate the source

For existing work, identify the layout the viewer actually loads, the source
that produces it and the assets each node uses. Check [project conventions](../projects.md)
before changing an output directory. For example, `engines/3d/examples/dining/build.ps1`
copies the layout from `engines/3d/examples/dining/` over `Build/3d/Dining/dining.scene.json`
on every build. Keep durable edits in the source.

For a requested comparison, [capture the original](scene-review.md) before
changing a layout or rebuilding a shared asset. Protect pending viewer edits
before rewriting the file.

## Plan the space

Start with the intended use, scale, key viewpoints and any required clearances
or sightlines. For a complex layout, block out the largest volumes and routes
with simple [geometry](geometry.md). Build those shapes as reusable assets.
Scene nodes place models or group children. Include a known-size reference if useful.
Check a plan view and the intended viewing height. A clear route from above
can disappear behind a foreground object.

Once the layout works, replace major surfaces and landmarks first, then fill
in smaller props and details. Retain origins, mounts and node IDs when swapping
placeholders. [Review each new asset](visual-review.md) on its own and again
in the scene. For a straightforward assembly, start with the available assets.

## Build the layout

Put `*.scene.json` above its runtime assets. Each `path` is relative to the
layout directory and stays inside it, without `..`, symlinks or junctions.
Use a self-contained GLB, successful GLB build directory or built session.
For new sessions, set `-Root` under the layout directory and derive the
relative path from the actual `session_path`. Stage external GLBs locally
when needed and keep track of their editable sources.

For example, save this as `pair.scene.json` beside the dining example's
built `Table`, `Chair` and `Lamp` directories.

```json
{
  "schema_version": 1,
  "assets": {
    "table": { "path": "Table" },
    "chair": { "path": "Chair" },
    "lamp": { "path": "Lamp" }
  },
  "nodes": [
    { "id": "set", "yaw_deg": -10 },
    { "id": "desk", "asset": "table", "parent": "set" },
    { "id": "left", "asset": "chair", "parent": "set", "position": [-1.02, 0, 0], "yaw_deg": 90 },
    { "id": "right", "asset": "chair", "parent": "set", "position": [1.02, 0, 0], "yaw_deg": -90 },
    { "id": "light", "asset": "lamp", "parent": "desk", "parent_mount": "TableTop" }
  ],
  "view": {
    "projection": "perspective", "reference_size": [1200, 900],
    "cameras": [
      { "id": "pair", "target": [0, 0.6, 0], "yaw_deg": -155, "pitch_deg": 22, "distance": 4 },
      { "id": "plan", "target": [0, 0, 0], "position": [0, 5, 0],
        "projection": "orthographic", "ortho_height": 3.6 }
    ]
  }
}
```

- Keep unique, stable, case-sensitive node IDs. A node without an asset
  groups its children. Moving `set` moves both seats, the table and the lamp.
  The lamp inherits the pose of the named GLB node on its parent.
- Confirm the target in **场景树** and check its parent frame. In this
  example `right` is on the group's +X side and appears on the left in
  the `pair` camera. For a screen-relative request, use the specified view.
- Positions are local to the parent or mount in metres. +Y is up. Positive
  yaw turns +Z toward +X. Use `yaw_deg` or `rotation_deg` (XYZ components,
  intrinsic YXZ). A positive `scale` number or XYZ triple acts before rotation.
  Convert picked world points to the local frame before entering them.
- A session asset follows `current`, including restores. To freeze it, set
  `revision` to a positive revision number on that asset. For a portable
  copy using standalone GLBs, point the copied layout at the selected files,
  remove session-only `revision` fields and validate the copy in place.

## Preserve interactive changes

[Check the scene](scene-review.md) and reuse its [live tab](workflows.md#interactive-preview).
Exit isolation, select the object or group in **编辑** and use W/E/R to move,
rotate or scale. Snap as needed. Numeric fields are local. Press **应用参数**
to commit a form edit in the tab. Undo or redo there before exporting.

**导出布局变更** downloads `layout.patch.json`. Save it before closing,
reloading or resetting the tab. Review the changed IDs and local transforms.
The patch excludes camera presets, visibility and measurements.

- For a hand-authored layout, set `$scene` to the original file and `$patch`
  to the export. Run `& $aa 3d scene apply $scene -Patch $patch -Json` when
  applying the requested edit. Check the exit code, `ok` and `changed_count`.
  The command verifies `source_sha256` and rewrites the JSON. Even a
  whitespace change can cause `scene_changed`. Reconcile the current file
  and draft before exporting a fresh patch. Never replace the digest to
  force an old patch through.
- For generated layouts, transfer the intended changes by node ID to the
  generator or its inputs. Regenerate the working layout. Handle copied
  build outputs the same way by editing the maintained source.

Validate the resulting file, verify the edited transforms in the live scene
and revisit the affected cameras. See “Edit a layout” in the selected
checkout's `engines/3d/docs/guides/SCENES.md` for the full editor controls.
