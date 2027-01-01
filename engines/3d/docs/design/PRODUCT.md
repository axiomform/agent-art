# 3D product scope

In agent-art, a creator and an agent can build 3D models and arrange
them in a scene. The creator can judge a visible result, describe what to
preserve and ask for an edit that can be inspected again later.

The source is a Python recipe that a person or agent can read, edit and
run locally with Blender. This makes it possible to share a construction
method across several pieces and to rebuild them from a host project's
own data. Reviewers can open the resulting model in a browser without
running the recipe.

## A request that can be checked

“Keep the lantern's handle and frame. Can I see it with amber light?”

The [lantern recipe](../../examples/arcane_lantern.py) gives the agent a
place to change the crystal palette. The creator can compare the two
versions from matching angles and check that the grip stayed in place.
They can choose the blue version for delivery and continue exploring the
amber one in the same [session](SESSIONS.md).

## Choosing a starting point

| Goal | What the creator needs |
| --- | --- |
| Study a single shape | An editable [model](MODELING.md), a sense of scale and views that expose its silhouette. A one-off build can answer the question. |
| Keep refining a piece | A brief, a working draft and a history of results to return to when an idea changes. |
| Judge an arrangement | A [scene](SCENES.md) with reusable assets, measurements and repeatable views. Existing exports can be reviewed directly. |

## Where a project takes over

The project supplies the intended use, scale references, visual direction
and acceptance criteria. A map study might ask whether a gate is visible
from an approach and how wide the opening is. A [review](REVIEW.md) can
show the sightline and the measured gap. The game determines which
characters can pass, how its camera moves and how the gate looks under
runtime lighting.

Delivery follows the intended use. A picture records one view. A model
export supports inspection or import. Continuing the design requires
the editable source and any project inputs it uses. A layout also needs
its referenced assets. The receiving project decides when to publish them.
