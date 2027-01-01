# Scenes

A scene describes how separate assets share a space. The
[dining room](../../examples/dining/dining.scene.json) uses four assets
to furnish a room with a table, four chairs and a lamp. The layout keeps
the assets separate so a creator can revise one model or one placement
without rebuilding the entire composition.

## Which change belongs where?

| Request | What changes |
| --- | --- |
| Move the west chair | The position of one instance. The other chairs keep their places. |
| Round every backrest | The shared [chair model](MODELING.md). All four instances use the revised shape. |
| Give one seat arms | A separate model for that seat and its asset reference. |
| Turn the whole dining set | The group containing the table and chairs. The lamp follows the table through its mount. |
| Hide the table to inspect the rug | Visibility in the review tab. Hiding the parent hides the lamp too. |

An instance keeps its identity as it moves. A group gives its children
a shared frame. The table can carry the lamp as a child attached to the
tabletop while the lamp keeps its own offset from that surface.

## Which version is in the room?

A placement can use an exported model or a [session](SESSIONS.md).
Following a session lets a designer see a new chair in context as work
progresses, including when the creator restores an earlier shape.
Pinning a revision holds the chair fixed while the designer experiments
with the rest of the room. Each asset can make that choice independently.

## When does a move last?

The viewer gives the designer a draft to try a move, undo it or export
the change. An exported patch records the proposed transforms against
the layout that was open. The source stays untouched until someone
applies the change. A model rebuild can refresh the chair beneath a
draft placement. A conflicting layout edit pauses synchronization so
the designer can preserve and reconcile the two versions.

For a hand-authored layout, the file itself holds the lasting decision.
For a generated layout, the generator or its inputs must reproduce it.
The [dining example](../../examples/dining/build.ps1) copies a maintained
layout into its output each time it runs. A change confined to that copy
lasts only until the next build. See the [scene guide](../guides/SCENES.md)
for authoring and editing, and the [viewer guide](../guides/VIEWER.md)
for inspecting the result.
