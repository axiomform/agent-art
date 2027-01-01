# Testing the 3D engine

Use PowerShell 7 at the repository root. Follow [setup](DEVELOPMENT.md#set-up-a-checkout)
for Blender checks. Use disposable sessions and layouts. The
[design walkthroughs](docs/design/FLOWS.md) explain what a creator should
observe in a longer workflow.

## Choose a check

| Change | Focused command | What to check |
| --- | --- | --- |
| [Python geometry](tests/test_geometry.py) | `./engines/3d/scripts/blender.ps1 -Script engines/3d/tests/test_geometry.py` | Local frames, repetitions and lofts agree in model space. Also run [solids](tests/test_primitives.py) or [paths](tests/test_paths.py) with the same launcher when relevant. |
| [Diagnostics](tests/test_inspection.py) | `./engines/3d/scripts/blender.ps1 -Script engines/3d/tests/test_inspection.py` | Invalid inputs produce the expected errors. Check which conditions remain warnings. |
| Export, materials, rendering or a shared engine change | `./scripts/verify.ps1 -Engine 3d` | Run the [default suite](#default-suite), including comparisons across Blender processes. |
| Embedded setup and skill | `pwsh -File engines/3d/tests/test_setup.ps1` | A host uses its own CLI and skill even with a competing command on PATH. Repeated setup verifies Blender without changing PATH or writing to the user profile. |
| Session state | `pwsh -File engines/3d/tests/test_sessions.ps1` | Failed builds, restore, branching, concurrent readers, interrupted writes, save and host rebinding preserve the expected baseline. |
| CLI viewer, scene loading or layout patches | `pwsh -File engines/3d/tests/test_viewer.ps1` | Check live changes, pinned snapshots, history, listener reuse, expiry, route isolation and rejected patches. |
| Browser logic | `npm test --prefix engines/3d/viewer` | [Node tests](viewer/tests/) exercise camera math, framing, transforms, undo, picking, measurements, resource reuse and out-of-order responses. |
| Rendered scene, capture or comparison | `pwsh -File engines/3d/tests/test_capture.ps1` | Exercise [the shipped bundle in a browser](#browser-and-capture) and inspect reports. |
| Documentation or navigation | [Documentation review](../../.agents/skills/development-docs/SKILL.md#review-a-change) | Check paths, anchors, task order, example inputs and references from the embedded skill. |

## Default suite

```powershell
./scripts/verify.ps1 -Engine 3d
```

[Verification](scripts/verify.ps1) uses the selected Blender. Supply
`-BlenderPath` for a one-off executable. The suite writes to
`Build/3d/Verification/` and can replace earlier test outputs. It runs the
engine checks, [setup](tests/test_setup.ps1), [sessions](tests/test_sessions.ps1)
and [CLI viewer tests](tests/test_viewer.ps1). The Node tests, headless
capture and external host integration have separate entry points.

- The [export recipes](tests/build.py) run in two Blender processes.
  Matching FBX and PNG bytes cover static and skinned meshes, including
  a pulley built with local frames. On a Blender upgrade, recheck the
  [FBX exporter](src/agentart/export.py) hooks for timestamps and object IDs.
- [Shader channel tests](tests/test_channels.py) check corner data, seams, bone
  weights and atlas pixels on an imported plume and mirrored sweep. Rotating
  the tip bone must leave the base fixed. Check raw GLB texture coordinates
  and all three imported UV sets. The plume's FBX and three PNGs must match
  with and without a preceding preview and GLB.
- [Standalone examples](tests/test_examples.py) round-trip through GLB.
  For both lantern palettes, the test checks positions, face order, UVs
  and all three RGBA8 maps (base color, metallic/smoothness and emission).
  [GLB checks](tests/test_glb.py) cover embedded pixels, triangle corners,
  normals, UVs, mounts and subsequent FBX export. [Rendering](tests/test_rendering.py)
  exercises the preview itself.
- The CLI checks use a combined preview and GLB for the arm and separate
  inspection and export for the post. Check the [build report](API.md#read-a-build-report)
  against the requested outputs.

## Browser and capture

Follow [viewer development](viewer/DEVELOPMENT.md) to install Node dependencies
and rebuild after source changes. The [capture test](tests/test_capture.ps1)
creates its own triangle GLB and uses a local headless browser. It can run
without Blender. To include it with the default suite, run
`./scripts/verify.ps1 -Engine 3d -Capture`.

The [browser scenario](viewer/tests/editor.browser.mjs) measures the model,
drags an edit handle with the camera locked, checks undo and applies an
exported patch. The captured image should omit controls and measurement
guides. Named, default and batch captures should produce the requested
views. Comparisons should distinguish a changed picture from changed
settings and reject damaged inputs.

## Trace a change by hand

- **Revision history.** Follow the [sword example](docs/guides/SESSIONS.md#build-compare-and-restore).
  After restoring revision 1 from revision 2, expect `current = 1` and
  `latest = 2`. Building again should create revision 3 with parent 1.
  [The session test](tests/test_sessions.ps1) also checks that a failed
  attempt leaves the previous successful preview available.
- **Scene edits.** Use a disposable [hand-authored layout](docs/guides/SCENES.md#write-a-small-layout).
  Move a single instance and export the patch. Before applying it, the file
  should still describe the original placement. After applying it, reopen
  the scene and check the changed placement and its siblings. Reapplying
  the original patch should return `scene_changed` and leave the file intact.

## Optional host project

With a compatible AgentMMO checkout, append `-AgentMMORoot <checkout>` to
the default command. [Host checks](tests/test_session_host.ps1) import
recipes from that project's `Client/Art` and write to this checkout's
verification area. They check a shield's dimensions, a staff attachment
and player variants. The default suite uses temporary fixtures for host
bindings and needs no external project.
