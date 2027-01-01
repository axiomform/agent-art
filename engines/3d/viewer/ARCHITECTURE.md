# Browser viewer

The [viewer entry point](src/main.ts) reads `model.json` from the
[local service](../scripts/viewer/PROTOCOL.md#viewer-service) and chooses
a fixed model, live session or live scene. A headless capture page enters
the [capture path](#capture) directly. See [viewer development](DEVELOPMENT.md)
for the bundle and checks.

## Live selection

The visible tab polls `state.json` every 1.5 seconds. Hidden tabs poll
every 30 seconds and check again on return. A fixed model only sends a
periodic HEAD request while visible. A status change can describe a
running or failed attempt while the last published model remains visible.

[Session selection](src/session.ts) tracks the requested revision B and
whether it follows `current`. Browsing history changes only the tab.
Comparison pins A, normally the parent of B. If a restore makes A and B
identical, selection looks for another available baseline. Both panes
share one camera and world scale.

The displayed selection stays separate from a pending request. Loaders
reuse active resources, prepare both sides before switching and discard
late results from superseded requests. A failed replacement can therefore
return the menus to the last displayed pair. [Model details](src/inspection.ts)
use the reported texture digests. The [session comparison](../scripts/sessions/ARCHITECTURE.md#revision-comparisons)
can also read older GLBs when digest data is incomplete.

## Scene replacement

1. [Scene assembly](src/scene.ts) keys templates by immutable asset URL.
   Each layout holds one reference per used URL. Cloned instances share
   geometry, materials and textures. [Disposal](src/assets.ts) releases
   those resources when the last layout drops its reference.
2. The browser builds the hierarchy in parent order and resolves each
   mount against the parent model's original node names. Missing or
   ambiguous names fail assembly. [Local transforms](src/transforms.ts)
   reflect recipe Z at the boundary to Three.js and preserve the GLB's
   own root transform.
3. A new request supersedes a pending load. Before displaying a complete
   layout, the editor checks again for changes made during decoding.
   Only a successful replacement releases the previous tree.

The [scene panel](src/panel.ts) keeps selection and visibility overrides
by surviving node ID. Isolation ends on replacement. Visible geometry
drives the displayed statistics and normal framing. Named camera clipping
uses the full layout bounds, including hidden objects, to keep depth
precision consistent with a fresh capture.

## Edit lifetime

The [editor](src/editor.ts) keeps local poses in a transform history
keyed to the source file digest. A completed drag or applied numeric
change forms one undo step. The [patch](../scripts/viewer/PROTOCOL.md#layout-patch)
contains differences from the baseline. Reloading the page loses unsaved
layout edits.

An active drag or pending numeric input pauses replacement. An asset-only
refresh keeps the digest and reapplies local changes. If the source
changes, an edited draft stays visible until the incoming file contains
all edited poses or the user resolves the conflict. Matching poses let
the tab accept a patch applied by the CLI and start a new history.

## View lifetime

The [stage](src/stage.ts) owns the renderer, controls and active camera.
[Scene views](src/views.ts) separate file presets from temporary presets.
A camera URL fragment selects the initial view and is consumed once.
With session storage available, a same-tab reload can restore the last
view and temporary cameras. An edited file preset updates a locked or
unadjusted selection. Removing it preserves the pose and unlocks navigation.

[Camera conversion](src/presets.ts) uses explicit angles for a vertical
view so a rotated plan retains its heading. Interactive orbit controls
take over only when navigation begins. [Guides](src/guides.ts) and
[surface picking](src/picking.ts) use the same coordinate convention
as the [scene contract](../scripts/viewer/PROTOCOL.md#scene-file).

## Capture

The [capture renderer](src/capture.ts) uses a separate drawing buffer.
It borrows the assembled meshes for a synchronous render, then detaches
them and restores the floor state. Opaque draw order follows first
material use in the layout so parallel GLB load order cannot decide
which material draws first at coplanar contacts.

The [interactive panel](src/capture-panel.ts) can include applied edits,
temporary views and mount labels. The [headless driver](capture.mjs)
supplies a frozen layout and named cameras, without polling or browser
storage. Only the latter writes a [capture manifest](../scripts/viewer/PROTOCOL.md#capture-manifest)
for offline comparison.
