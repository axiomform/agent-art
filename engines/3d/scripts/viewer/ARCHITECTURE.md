# Viewer service and scene commands

[View](command.ps1) launches a PowerShell child serving a page on loopback.
[Scene commands](inspect.ps1) can resolve the same layout and asset bytes
without a listener. Both paths use [model loading](model.ps1) and
[scene resolution](scene.ps1). Neither executes a recipe.

## Listener lifetime

The [server](server.ps1) reads the initial snapshot, opens a random
loopback port under a unique path and loads the HTML, CSS and compressed
viewer bundle into memory. Its first line of standard output reports
startup to the CLI. It shuts down after 600 seconds without a request.
See [HTTP resources](PROTOCOL.md#viewer-service) for what reaches a tab.
Working files, build inputs and logs stay outside the served resources.

Fixed GLBs, export directories and pinned revisions get static snapshots.
For a live session or scene, the CLI serializes startup with a mutex and
keeps a receipt under `%TEMP%/AgentArt/3d/Viewers`. The key includes the
checkout, target path, session or scene identity and modification times
of the server and viewer files. Camera selection travels separately in
the URL fragment. Reuse requires a matching process and live state. A
repeat invocation still checks the requested files and camera so a stale
preview cannot hide a CLI validation error.

## Live reads

| Target | Refresh trigger | What the server retains |
| --- | --- | --- |
| [Session](live.ps1) | Digest of `Session.json` changes | Revision summaries, current model bytes and at most one other loaded revision. |
| [Scene](scene.ps1) | Layout or session index digest changes, or a standalone GLB or associated report changes size or modification time | The resolved layout with its asset snapshots and the previous set of routes for requests in flight. |

Session refresh checks the workspace identity and previously recorded
manifest digests. It loads a changed `current` through the same
[revision checks](../sessions/ARCHITECTURE.md#workspace-format) used by
the CLI. Historical entries need only their manifests until selected.
The browser can request an exact revision even if a newer build completes
between reading the history and fetching the GLB.

Scene refresh reads each distinct session index once per resolution, even
when several asset IDs follow that session. Different pinned revisions can
coexist. Each resolved path and revision pair can reuse its previous GLB
when its stamp still matches. Changed bytes get a fresh route. A layout
edit can therefore reuse assets, and an asset change can replace a model
without invalidating a [layout patch](PROTOCOL.md#layout-patch).

The server publishes the complete [manifest](PROTOCOL.md#resolved-scene)
and registered assets together. A refresh failure keeps the last complete
set available and exposes a short status message. The
[browser](../../viewer/ARCHITECTURE.md#scene-replacement) independently
checks GLB decoding, attachments and pending edits before replacing its
display.

## Writes and offline review

[Apply](apply.ps1) targets the original scene document. It stages the
edited JSON beside it, serializes competing applies with a scene mutex
and compares the original digest again before replacing the file.
The live server discovers that change through its usual read path.

[Capture](review.ps1) freezes the resolved manifest and registered GLBs
in a temporary directory. The [Node driver](../../viewer/capture.mjs)
intercepts browser requests and supplies those resources to one headless
page. All cameras use that single snapshot, independently of later builds
and live tabs.

[Comparison](compare.ps1) reads two [capture sets](PROTOCOL.md#capture-manifest)
and [checks the PNGs](images.ps1) while composing the report with
System.Drawing. Both review commands assemble results in a private work
directory before publishing to the requested new or empty destination.
See [verification](../../TESTING.md) for listener and capture scenarios.
