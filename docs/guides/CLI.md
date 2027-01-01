# Command reference

Run `./scripts/agent-art.ps1` from the agent-art root in PowerShell 7.
For a new checkout, start with [setup](../../DEVELOPMENT.md#set-up-a-checkout).

| Command | Task |
| --- | --- |
| `doctor` | [Check the embedded checkout](../../DEVELOPMENT.md#check-the-environment) |
| `inspect`, `export`, `preview` | [Build a recipe once](#inspect-export-or-preview-a-recipe) |
| `session new`, `session list`, `session status` | [Start a workspace](SESSIONS.md#continue-a-creative-session) or [find one](SESSIONS.md#resume-in-a-new-process) |
| `session build`, `session history`, `session compare`, `session restore` | [Revise a model](SESSIONS.md#build-compare-and-restore) |
| `session save` | [Save a copy](SESSIONS.md#save-a-version-and-rebind-host-imports) |
| `view` | [Open a GLB, build, session or scene](VIEWER.md) |
| `scene validate`, `scene cameras` | [Check assets and list cameras](SCENES.md#review-a-scene-from-named-cameras) |
| `scene apply` | [Apply edits from the viewer](SCENES.md#edit-a-layout) |
| `scene capture`, `scene compare` | [Capture named views and compare sets](REVIEW.md) |

`doctor`, `session`, `view` and `scene` accept `-Json`. Check both
`$LASTEXITCODE` and the returned `ok` value. For `inspect`, `export`
and `preview` read [Report.json](../../API.md#read-a-build-report) in
the output directory.

## Inspect, export or preview a recipe

Use the [command script](../../scripts/agent-art.ps1) to run a trusted Python
recipe in background Blender. Pass the file path after the command or
with `-Recipe`. The default entry is a zero-argument
`build()` returning a [Model](../../API.md#inspect-a-model). Select another
function with `-Entry`. The [loader](../../src/agentart/recipe.py) runs the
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

`inspect`, `export` and `preview` print output paths and write `Report.json`
on success.

| Command | Additional files | Default directory |
| --- | --- | --- |
| `inspect` | None | `Build/Inspect/<recipe>` |
| `export -Format glb` | `Model.glb` | `Build/Export/<recipe>` |
| `preview` | `Preview.png` and four transparent views | `Build/Preview/<recipe>` |
| `preview -Glb` | The same five images and `Model.glb` | `Build/Preview/<recipe>` |

The combined command constructs and inspects the model once. GLB is
the default and only CLI export format. See [GLB snapshots](../../API.md#export-a-glb)
for the rigging limits. `-Variant` applies to both the GLB and the images.
Blender 4.5.18 may warn about multiple texture samplers when it combines
metallic and roughness. Both inputs share one image and sampler here.
The [GLB test](../../tests/test_glb.py) checks both channels after export.

The default directory name includes the entry for functions other than
`build`. Use separate `-OutputDirectory` values to keep previous runs.
Check the exit code and the report's `artifacts` before opening files.
A failed inspection writes diagnostics without replacing the previous
images or GLB. Older files may remain when requesting fewer outputs.

### Recipe options

| Option | Commands | Use |
| --- | --- | --- |
| `-Entry hinge` | All three | Call a different zero-argument function. |
| `-OutputDirectory Build/Trial` | All three | Choose a directory for the report and any artifacts. |
| `-ImportRoot <directory>` | All three | Search the host's Python import root after the recipe directory. |
| `-BlenderPath <executable>` | All three | Use an existing installation of the pinned version. |
| `-Format glb` | `export` | Export one self-contained GLB. |
| `-Variant BlueBaseColor` | `export`, `preview` | Use a key from `model.variants` as the base color map. |
| `-Glb` | `preview` | Write a GLB alongside the images. |
| `-Size 512` | `preview` | Set the square image size per view, 128–2048 pixels. The default is 512. |
| `-Layout overview` | `preview` | Render a plan and three elevated views for terrain or maps. The default is `standard`. |
| `-Clay` | `preview` | Render matte clay images. Omit `-Variant` in this mode. The GLB retains its colors. |
| `-FrameFrom <Report.json>` | `preview` | Lock the framing to a previous preview of the same layout. |

For a one-off preview with a host import, first save
`from arcane_lantern import build` in `Build/light.py` as in the
[session example](SESSIONS.md#save-a-version-and-rebind-host-imports).
Pass the import root directly to `preview`. If a builder requires project
data, supply it inside the recipe's zero-argument `build()` function.

```powershell
./scripts/agent-art.ps1 preview Build/light.py -ImportRoot ./examples -Glb
```

See the [preview API](../../API.md#preview-a-model) for view directions, units
and model ownership.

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

- [Tidekeeper](../../examples/arcane_lantern.py) combines millimetre sections,
  a closed orbit and individually colored crystal facets. Try the
  [warm and cool versions](SESSIONS.md#make-a-lantern-with-two-light-colors).
- [Sunreach](../../examples/watchtower.py) reuses four local wall frames,
  extrudes arch stones and repeats beams and gallery rails. The `Beacon`
  mount marks the center of the hanging light.
- [Verdigris](../../examples/clockwork_beetle.py) uses nested orientations for
  its gears, mirrored legs and shell sections. The `Winder` mount follows
  the yaw of the key.
- [Luminous plume](../../examples/luminous_plume.py) joins a brass ferrule to a
  curved, emissive loft. The last command writes `LuminousPlume.fbx` with
  two bones plus sibling base color, metallic/smoothness and emission PNGs.
  The preview command writes a static `Model.glb`. Both preserve the
  [optional channels](../../API.md#optional-shader-channels).

See the [modelling API](../../API.md#build-a-mesh) for units, profile conventions
and the difference between an open end and a closed path.

To rotate the lantern, [view the GLB build](VIEWER.md#view-a-finished-model).
For a custom script that calls the Python API directly, use the
[Blender launcher](../../DEVELOPMENT.md#run-a-recipe).
