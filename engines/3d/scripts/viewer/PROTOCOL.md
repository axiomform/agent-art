# Scene and viewer contracts

An author writes a [scene file](#scene-file). The CLI delivers a
[resolved scene](#resolved-scene) to the browser, which can return a
[layout patch](#layout-patch). For repeatable image review, the CLI
produces a [capture manifest](#capture-manifest) and accepts two capture
directories for [comparison](#comparison-manifest).

## Scene file

Use a `*.scene.json` file with integer `schema_version` 1, a nonempty
[`assets`](#assets) object and a nonempty [`nodes`](#nodes-and-transforms)
array. Optional fields are a display `name`, a [`view`](#view-and-cameras)
object and a [`guides`](#guides) array. The default name is the filename
without `.scene.json`. See the [dining layout](../../examples/dining/dining.scene.json)
and its [build script](../../examples/dining/build.ps1).

[Validation](scene.ps1) rejects unknown fields. Spell keys and enumeration
values exactly. IDs and names are nonblank strings. IDs are case-sensitive
and unique within their own collection. Use finite numbers. Points are
`[x, y, z]` in metres with +X right, +Y up and +Z forward. Angles in
the scene are degrees.

## Assets

Each asset key maps to an object with a required `path` and optional
`revision`. All declared assets must resolve, including those without
a visible placement. Paths are relative to the layout directory and
must stay inside it. Exclude absolute paths, `..`, links, junctions,
colons and components ending in a space or dot.

| Target | Requirements |
| --- | --- |
| Self-contained GLB | GLB 2.0 with embedded resources. A file named `Model.glb` beside `Report.json` also goes through the build report checks. |
| Build directory | A successful v2 [report](../../API.md#read-a-build-report) with an empty `errors` array, `artifacts.glb` equal to `Model.glb`, export format `glb` and matching byte count. |
| Session directory | A [committed revision](../sessions/ARCHITECTURE.md#workspace-format). Only this target accepts a positive integer `revision` to pin it. Omission follows `current`, including restores. |

[Model loading](model.ps1) checks the binary header and length. The
[browser loader](../../viewer/src/assets.ts) decodes the GLB and rejects
external dependencies. A successful `scene validate` confirms file and
graph checks. Rendering also requires successful decoding and mount lookup.

## Nodes and transforms

Each node has an `id` and optionally a display `name`. At least one node
must specify an `asset` key. Omitting `asset` creates a group.

| Field | Meaning and default |
| --- | --- |
| `parent` | Node ID, in any declaration order. Omission places the node at the root. Cycles are invalid. |
| `parent_mount` | Unique, exact GLB node name in a parent with an asset. The browser attaches the child at that node's transform. |
| `position` | Local translation, default `[0, 0, 0]`. |
| `yaw_deg` | Rotation about Y from +Z toward +X, default 0. |
| `rotation_deg` | Alternative to `yaw_deg`. Supply X, Y, Z components in intrinsic YXZ order. `[0, 30, 0]` equals yaw 30. |
| `scale` | Positive uniform factor or three positive X, Y, Z factors, default 1. |
| `visible` | Boolean, default true. Hiding a node hides its descendants. |

[Transforms](../../viewer/src/transforms.ts) scale, rotate and translate
in the parent or mount frame. Root transforms use world coordinates.
The GLB retains its own origin.

## View and cameras

| Optional `view` field | Meaning and default |
| --- | --- |
| `lighting` | `studio` (default), `warm` or `cool`. |
| `floor` | Boolean studio grid, default false. Independent of the measurement grid. |
| `projection` | `orthographic` (default) or `perspective`. |
| `fov_deg` | Vertical perspective field of view, 15–100 inclusive, default 45. |
| `reference_size` | `[width, height]` in positive integer pixels. The frame preserves its aspect ratio. |
| `cameras` | Ordered array of named presets, default empty. |
| `default_camera` | Existing camera ID. Without a preset or restored pose the interactive view fits the layout. |

Each [preset](../../viewer/src/presets.ts) requires `id` and a world-space
`target`. It accepts a display `name` and exactly one way to specify the eye.

- Give a world-space `position` distinct from `target`.
- Give `yaw_deg`, `pitch_deg` and positive `distance` along the viewing axis.
  Yaw 0 looks along +Z and yaw 90 along +X. Pitch ranges from −90° looking
  straight up through 0° horizontal to 90° looking straight down. The
  angular form preserves a rotated heading in a vertical view.

The camera inherits `view.projection` unless it specifies `projection`.
Perspective presets can override `view.fov_deg` with their own `fov_deg`
and must omit `ortho_height`.
Orthographic presets require a positive `ortho_height` in metres for the
vertical span and must omit `fov_deg`. A wider frame shows more of the
horizontal extent at the same vertical lens.

## Guides

Guides stay in world coordinates as nodes move. Both types require
`id` and accept a display `name`.

| `type` | Additional required fields |
| --- | --- |
| `circle` | `center` and positive `radius` in metres for a horizontal ring at the center's Y. |
| `distance` | Distinct `from` and `to` points for a line segment. |

Guides, the measurement grid and edit handles are excluded from picking
model surfaces, framing, statistics and screenshots.

## Layout patch

The [editor](../../viewer/src/editor.ts) downloads `layout.patch.json`.
It contains only the following fields.

| Field | Requirement |
| --- | --- |
| `schema_version` | Integer 1. |
| `source_sha256` | 64 hexadecimal digits for the exact bytes of the source scene file. Even whitespace changes can invalidate a patch. |
| `changes` | Nonempty array. Each entry identifies one existing node by `id`, once per patch, and supplies at least one changed local transform field. |

Allowed fields beside `id` are `position`, `yaw_deg` or `rotation_deg`,
and `scale`. Values replace the corresponding fields. Setting one rotation
form removes the other. All [transform rules](#nodes-and-transforms) apply.
Camera, selection, visibility, isolation and measurements remain outside
the patch.

[Apply](apply.ps1) validates the changes and resulting scene, rechecks
the file digest before replacement and writes reformatted JSON atomically.
Success returns `scene_path`, `changed_count` and the new `source_sha256`.
A stale patch returns `scene_changed` and leaves the current file intact.
A competing apply can return `busy`. A generated layout also needs the
corresponding change in its generator or inputs to survive a rebuild.

## Viewer service

`view -Json` returns `url`, `name`, `revision`, `live`, `process_id` and
`idle_seconds`. A scene adds `kind` equal to `scene`. The optional
`#camera=<encoded ID>` fragment selects a camera in the browser. Keep
the trailing slash of the listener URL.

The [service](server.ps1) accepts GET and HEAD under that exact URL.
The page, `style.css`, `viewer.js` and the following resources are
read-only. Unknown resources return 404, unsupported methods 405 and
unavailable reads can return 503.

| Target | Relative resources |
| --- | --- |
| Fixed model or pinned revision | `model.json`, `Model.glb` and, when declared and present, `Preview.png`. |
| Live session | Current model resources, `state.json` and the same model resources under `revisions/<number>/` for committed numbers. |
| Live scene | `state.json`, `model.json` and registered `assets/<number>/Model.glb` snapshots. |

For a single model, [metadata](../../viewer/src/session.ts) includes its
name, live flag, revision, dimensions, counts, selected variant, texture
digests, mount positions, warnings and flags for bind pose, overview and
sheet availability. Report-dependent values can be absent or null.
Session state exposes `session_id`, `process_id`, `current`, `status` and
`revisions`. Each history entry carries a number, parent, message and UTC
time, or a number and `unavailable`. Load all resources for a selected
number under the same revision path to avoid mixing different builds.

## Resolved scene

The [resolved manifest](../../viewer/src/scene.ts) at `model.json` has
`kind` equal to `scene`, `schema_version` 1, `live` true, `name`,
`scene_id`, `version`, `source_sha256`, `assets`, `nodes`, `view` and
`guides`. Missing `view` and `guides` become an empty object and array.
Each asset now carries a registered relative URL prefix in `path` and
model metadata in `meta`. Append `Model.glb` to that prefix.

- `scene_id` identifies the local scene path. `source_sha256` identifies
  the source layout bytes used for a patch. `version` changes when the
  layout or a resolved asset changes. An asset rebuild alone can change
  `version` while leaving `source_sha256` intact.
- `state.json` supplies `scene_id`, `process_id`, `version`, `status` and
  an optional `message`. A changed session identity or corrupt revision
  can set `restart`. A failed refresh keeps the last complete manifest
  available.

[Scene commands](inspect.ps1) return `ok` and `command` in JSON mode.
`validate` reports `name`, `status`, `asset_count`, `node_count`,
`camera_count`, `guide_count` and `source_sha256`. The `cameras` command
includes `name`, `status`, `projection`, `fov_deg`, `default_camera`,
`reference_size` and `cameras`.

Status is `ready`, `running` or `failed`. A followed session with a running
or failed build can still supply its current committed asset. Failure
takes precedence across followed sessions. Check status even after a
successful command.

## Capture manifest

[Capture](review.ps1) writes `Capture.json` (schema 1), a
`ContactSheet.png` and one PNG per selected camera in a new or empty
directory. Use one named camera, all presets in file order or the
default camera. A missing selection without a default is invalid.

| Fields | Meaning |
| --- | --- |
| `scene`, `scene_sha256`, `status`, `created_utc` | Layout name, source file digest, resolved status and capture time. |
| `assets`, `hidden_nodes` | Each asset's ID, revision and GLB SHA-256, plus IDs explicitly marked invisible. |
| `renderer`, `viewer_sha256` | Three.js, graphics device and browser identification, and digest of the uncompressed viewer script. |
| `resolution` | Explicit width and height together, else the reference size, else 1920 × 1080. Each side must be 1–8192 pixels, with at most 16,777,216 pixels total. |
| `mode`, `background` | `original` (default), `clay` or `wire`. Background is `slate` (default), `light`, `black` or `transparent`. |
| `lighting`, `floor` | Effective scene lighting and grid visibility. Black hides the floor. |
| `captures` | Ordered records with `camera` ID, optional `name`, PNG `file` and `sha256`, and resolved world-space pose and lens. |

A [capture record](../../viewer/capture.mjs) includes both `position` and
the angular fields, plus `target`, `projection` and the matching lens.
To write a scene preset choose one eye representation. Always read
`file` because unsafe or colliding camera names receive distinct filenames.
The JSON command result includes `output_directory`, `manifest`,
`contact_sheet`, `status`, `scene`, `resolution` and `captures`.

## Comparison manifest

[Comparison](compare.ps1) accepts two original capture directories.
It checks each manifest and verifies [PNG dimensions and digests](images.ps1).
It writes `Compare.json` (schema 1), `Report.html` and comparison PNGs
to a new or empty directory. The JSON command result includes
`output_directory`, `manifest`, `report` and `comparisons`.

`before` and `after` preserve both input manifests. Each entry in
`comparisons` contains `camera`, `status`, `changes`, output `file`
and `panel_size`. Pair by case-sensitive camera ID regardless of order.

| Status | Condition |
| --- | --- |
| `added` or `removed` | The ID occurs only after or only before the change, respectively. |
| `settings_changed` | Renderer, viewer digest, mode, background, lighting, floor, resolution, projection, pose or lens differ. `changes` lists the differing fields. |
| `unchanged` | Matching settings and identical PNG digests. |
| `changed` | Matching settings and different PNG digests. |

Numeric pose and lens comparisons allow an absolute difference of 1e-9
and wrap yaw by 360°. Layout and asset digests can change independently
of camera settings. A byte difference alone cannot identify its cause.
Report panels scale down above 4096 pixels on either axis. Use the
original images for full-resolution or alpha checks.

## Command errors

Failed JSON commands return `ok` false, `code` and `error`, with a nonzero
exit code. See [viewer tests](../../tests/test_viewer.ps1) and
[capture tests](../../tests/test_capture.ps1) for examples.

| Code | Check |
| --- | --- |
| `invalid_argument` | Command options, selected camera, size or destination. |
| `invalid_json`, `unsupported_schema`, `invalid_scene` | JSON syntax, scene or patch version, fields and references. |
| `unsafe_path`, `not_found` | Asset location, missing file or unavailable revision. |
| `invalid_report`, `invalid_glb` | Build result, declaration, header and byte counts. |
| `scene_changed`, `busy` | Source identity or concurrent update during a read or patch. |
| `capture_unavailable`, `capture_failed` | Node.js or Playwright availability, then browser startup and rendering diagnostics. |
| `invalid_capture` | Original manifest and PNG names, dimensions and digests. |
