# Modeling

A recipe expresses how to build a model. It can keep related dimensions,
repeated shapes and color choices together so the next edit can preserve
the relationships that give the piece its character.

## What belongs together

In the [dining set](../../examples/dining/dining.py), the four legs and
curved back form one chair. A change to leg taper belongs in the chair
recipe. Each chair has a separate place at the table, so the
[scene](SCENES.md) controls which way it faces. A single recipe file can
provide several such models.

Parts of a model share a mesh and a physical scale. A creator can describe
small details in millimetres and still judge the finished piece in metres
beside other assets. Local frames let a detail follow its support. In the
[watchtower](../../examples/watchtower.py), the same pattern can face a
different direction on each wall.

## What other objects can rely on

The origin anchors a placed object in the scene. A named mount gives
other objects a position and orientation to use. For example, the table
defines its own tabletop mount. Changing the height of the table and
moving its mount together keeps the lamp seated without revising each
layout. A replacement table needs the same attachment convention.

## What a material or rig communicates

A base color variant lets a creator try a different finish on the same
shape. Emission is a separate choice. Changing the glowing facets of the
[lantern](../../examples/arcane_lantern.py) from blue to amber changes
both their base color and their emission. Its light mount gives the host
a location for a light. The host decides how that light affects the room.

The [luminous plume](../../examples/luminous_plume.py) combines a rigid
base, a flexible tip and extra data for a shader. The preview and GLB
show the bind pose. An FBX can carry the skin and bones into another
tool. Judging motion and shader effects requires the intended rig and
shader in that environment. The [Python API](../../API.md) describes
the construction choices and what each export preserves.
