# Local viewer

Use `./scripts/agent-art.ps1 3d view` to inspect a model or scene in a WebGL 2 browser.
Run it from the checkout root in PowerShell 7 and open the printed URL.
The shipped viewer can display existing files without Blender, Node.js
or recipe execution.

| Target after `view` | What the tab shows |
| --- | --- |
| `<file.glb>` | A static, self-contained GLB. A report is optional. |
| `<build-directory>` | A static model from a [successful report](../../API.md#read-a-build-report) declaring `Model.glb`. |
| `<session>` | The [current committed revision](#follow-a-working-session) with live updates and history. |
| `<session> -Revision 1` | One pinned revision from the session. |
| `<layout.scene.json>` | A [live layout](SCENES.md#assemble-a-scene) with the assets it references. Use `-Camera <id>` to open a named view. |

## View a finished model

[Build the lantern](CLI.md#try-the-modelling-examples) once if needed.
The first command below requires [setup](../../DEVELOPMENT.md#set-up-a-checkout).
Then choose either `view` command. In this example, both read the adjacent
`Report.json` and include the Blender sheet and inspection details.

```powershell
./scripts/agent-art.ps1 3d preview engines/3d/examples/arcane_lantern.py -Glb -OutputDirectory Build/3d/Examples/Lantern
./scripts/agent-art.ps1 3d view Build/3d/Examples/Lantern
./scripts/agent-art.ps1 3d view Build/3d/Examples/Lantern/Model.glb
```

For a file named `Model.glb`, the viewer checks a sibling `Report.json`
whenever one exists. If the report describes a failed build or omits the
GLB, regenerate the directory with `preview -Glb` or `export`. An
independent GLB can be opened on its own.

Build, export and preview commands leave the browser closed.
The [agent-art skill](../../../../.agents/skills/agent-art/SKILL.md) opens the
finished model in the Codex in-app browser after reviewing the Blender
images.

## Inspect shape and scale

- Drag to orbit, right-drag to pan and scroll to zoom. Press **F** to fit
  the current angle. The standard views follow the recipe axes. Choose
  materials, clay or wireframe and change the light or background. The
  footer lists triangles and width × height × depth. Rigged agent-art
  exports are static. Use **四视图** to check the original Blender sheet
  when present. Browser lighting can differ from Blender or the game.
- The [dining room](SCENES.md#assemble-a-scene) opens in **透视** (perspective).
  In free view, use the degree selector on the right to compare lenses.
  A larger angle brings the camera closer and emphasizes depth.
  Press **P** to switch to **正交** (orthographic)
  for parallel lines and a plan view. Projection is independent of the
  front, side, back and top presets. The same controls work for individual
  models and synchronized comparisons.
- Click an instance or select a group in **场景树** to see its bounds.
  Double-click or choose **聚焦** to frame the selection from the current
  direction. **隔离** shows the selected subtree alone. Press **F** to fit
  all visible objects. The checkboxes control visibility and **重置**
  restores the file's visibility settings. These actions only affect the tab.

## Follow a working session

[Build or resume a session](SESSIONS.md) and set `$s` to its
`session_path`. After the first successful build, open the returned URL
and keep that tab while editing the working `model.py`.

```powershell
$viewer = & ./scripts/agent-art.ps1 3d view $s -Json | ConvertFrom-Json
if ($LASTEXITCODE -or !$viewer.ok) { throw $viewer.error }
$viewer.url
```

Publish a new revision from that workspace after editing the recipe.

```powershell
./scripts/agent-art.ps1 3d session build $s -Message 'Adjust proportions'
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
  Older reports without digests show unknown changes. Use
  [session compare](SESSIONS.md#read-a-comparison) for the full report
  and its GLB fallback.
- Model changes preserve pan, orbit, zoom, projection scale, lighting,
  background and display mode. The camera also survives a same-tab reload
  when session storage is enabled. Press **F** to reframe both models.
  **挂点** toggles mesh attachment labels. **详情** includes warnings.
  **四视图** opens the Blender sheet for each selected version.

To share a fixed snapshot locally, run
`./scripts/agent-art.ps1 3d view $s -Revision 1`.

## Reopen a preview

A live tab keeps the local [viewer service](../../scripts/viewer/PROTOCOL.md#viewer-service)
active. After ten minutes without requests, the process exits. Run
`view` again if the URL has expired. Protect [unsaved scene edits](SCENES.md#edit-a-layout)
before closing or reloading a tab.

With `-Json`, check `ok` and read `url`, `name`, `revision`, `live`,
`process_id` and `idle_seconds`. A live session URL gives access to
revision numbers, messages and times. Keep it local. For review outside
this machine, share [images](REVIEW.md) or [save a model](SESSIONS.md#save-a-version-and-rebind-host-imports).
