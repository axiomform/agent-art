# Design walkthroughs

These examples trace a request from the creator's intent to a result they
can check. They illustrate the design. [Test scenarios](../../TESTING.md)
describe how to exercise the implementation.

## Try a warmer lantern and keep both choices

The creator likes the silhouette of the [Tidekeeper lantern](../../examples/arcane_lantern.py).
They want to see amber light without disturbing the handle.

| Moment | What changes | What the creator can check |
| --- | --- | --- |
| Establish a baseline | The first successful build records the blue version as revision 1. | The core is visible between the posts. The grip sits at the top of the handle. |
| Try amber | The recipe changes the [color and emission](MODELING.md) of the glowing facets. Revision 2 inherits the original framing. | The crystal reads warmer in the [matched views](REVIEW.md). Dimensions and mount poses agree. |
| Return tomorrow | The creator reopens the same [session](SESSIONS.md) with the current brief and draft. | Both versions remain available. Looking at revision 1 leaves the amber draft in place. |
| Deliver blue | A saved copy of revision 1 starts its own history. | The copy opens with the blue model. The original workspace still holds both choices. |

**What if the amber build fails?** The view can still show the blue
revision while the draft contains the amber change. The attempt explains
the failure. The creator can correct the draft and try again. The first
successful amber build would still be revision 2. The [lantern guide](../guides/SESSIONS.md#make-a-lantern-with-two-light-colors)
shows how to try both colors.

## Move one chair and keep the new arrangement

In the [dining room](../../examples/dining/dining.scene.json), the creator
wants more space between the west chair and the sideboard. The other
three seats should stay where they are.

| Moment | What changes | What the creator can check |
| --- | --- | --- |
| Record the room | The creator measures the gap and captures the original layout from the plan and table cameras. | The plan shows the spacing. The table view shows how the chair sits in the group. |
| Try a move | The creator slides one [instance](SCENES.md) toward the table in the viewer. | The creator can measure the new gap and inspect the seat's clearance at the table. The other chairs stay put. |
| Keep the decision | The exported change identifies the seat and its new pose. The author transfers that pose to the maintained layout and rebuilds the example. | The chair appears in its new position even in a fresh view of the rebuilt room. |
| Review the result | Another [capture](REVIEW.md) uses the same cameras. | The creator can inspect the movement in context and check the clearance again. |

**What if the layout changes elsewhere?** A patch based on the earlier
file cannot be applied to the changed file. The designer can keep the
exported draft, check whether the seat still has the same parent and
reconcile the intended move with the new arrangement. A change of parent
can give the same local position a different place in the room.
See [keeping edits](../guides/SCENES.md#keep-your-edits) and
[comparing captures](../guides/REVIEW.md#compare-scene-captures) to try the workflow.
