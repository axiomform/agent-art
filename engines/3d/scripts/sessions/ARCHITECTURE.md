# Session storage

One workspace holds an editable model and an append-only revision history.
The [command dispatcher](command.ps1) separates readers from writers. Only
`build` starts Blender. See the [session guide](../../docs/guides/SESSIONS.md)
for the authoring workflow.

## Workspace format

| Path | Owner and contents |
| --- | --- |
| `model.py`, `Brief.md` | Editable source and notes. The source hash alone determines whether a built draft is dirty. |
| `Session.json` | Schema 1 index with workspace ID, name, entry point, import binding, defaults, `current`, ordered `revisions` and `last_attempt`. |
| `revisions/0001/Revision.json` | Schema 1 manifest for revision 1. Each number uses at least four decimal digits. The index pins the SHA-256 of each manifest. |
| `attempts/<id>/` | Per-build inputs, progress, logs and failure diagnostics as available. The staged snapshot starts here. |
| `backups/<id>/model.py` | A verified draft copy requested during restore. |
| `comparisons/<id>/` | Regenerable review of two committed versions. |

Each manifest records its number, parent, UTC timestamp, message, entry,
settings, framing reference, environment and file digests. A full
[snapshot read](storage.ps1) verifies the manifest against the index and
checks exactly the declared files against their SHA-256 digests. These
are the frozen recipe and brief, the [v2 report](../../API.md#read-a-build-report), `Model.glb`,
`Preview.png` and the four PNGs named by `preview.views`. Committed
files are read-only. A manifest-only read can supply a history label
without validating every image. A full read reports damage as
`corrupt_revision`.

[Status](workspace.ps1) derives `latest` from the highest committed number.
`current` is the next build's parent and usual framing reference. Both
are null before the first commit. Restoring R1 after R2 and building
again creates R3 with parent R1. A failed attempt changes neither number.

## Publication

`build`, `restore` and `compare` acquire an exclusive handle on
`.write.lock` before reading and repairing the workspace. Contention
returns `busy`. Readers can still open the index during replacement.

1. [Build](build.ps1) records a running attempt, copies the two working
   files to its snapshot directory and records their hashes and settings.
   Later edits remain in the working files.
2. It checks the host binding and framing reference, then runs a single
   [combined preview and export](../../src/agentart/ARCHITECTURE.md#inspection-and-publication)
   on the frozen recipe. A failed attempt records the stage and a path
   to the inspection report or `Failure.json`.
3. It verifies frozen inputs, output names and sizes, settings, view
   records and triangle counts. It writes the manifest, makes the files
   read-only and moves the snapshot to the next numbered directory.
4. Atomic replacement of `Session.json` publishes the new index, current
   selection, defaults and successful import binding together. A directory
   alone cannot establish a commit.

The environment records the Blender version and available engine and host
Git metadata. Only the two working files are frozen as authoring inputs.
External modules, data, uncommitted host edits and random inputs remain
outside the snapshot. For a bound host project, [dependency checks](workspace.ps1)
warn about missing Git metadata, uncommitted changes or drift from the
recorded project. A required missing or unbound import root blocks rebuilding.

## Restore and save

[Restore](versions.ps1) verifies the target and protects unbuilt changes
with `dirty_draft` unless a backup is requested. It records a pending
restore, checks the current source again, replaces only `model.py` and
then commits the target's number and settings. The live brief, local
binding and later revisions survive the switch.

Save reads one verified snapshot into a new workspace outside the original.
Both new and saved workspaces publish by renaming a prepared sibling
directory to an unused destination. Save verifies the independent R1
before the rename. It keeps the selected brief, recipe and output bytes,
clears parent and framing links, and records the old session ID and
revision in `origin`. A project-dependent copy keeps its recorded project
metadata and needs a new local import binding before building.

## Recovery

The next writer runs [Repair-Session](versions.ps1) under the lock and
returns its actions in `recovery`.

- Unindexed numeric revision directories move to `attempts/unpublished-*`.
- A still-running attempt becomes a failed attempt at stage `interrupted`.
- If a pending restore's target hash matches the draft, recovery verifies
  the target and completes the switch. Otherwise it clears the pending
  record and retains the draft and previous baseline.

Use [session tests](../../tests/test_sessions.ps1) to check these transitions.

## Revision comparisons

[Compare](compare.ps1) reads two verified snapshots and writes
`Comparison.png` and `Comparison.json` under a fresh comparison ID.
The saved reports supply framing and texture information. If a texture
lacks a source digest, the comparison uses embedded PNGs on both sides
to keep the inputs comparable. It leaves the snapshots untouched and
can run without Blender or a bound host. See [how to read a comparison](../../docs/guides/SESSIONS.md#read-a-comparison)
for tolerances and missing maps.
