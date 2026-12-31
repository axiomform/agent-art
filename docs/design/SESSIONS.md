# Creative sessions

A session keeps work on one model together across conversations. The
creator can leave a design unfinished, return to the same workspace and
recover both the piece and the thinking behind it.

## What survives a build

| Part of the work | Question it answers |
| --- | --- |
| Working brief | What should we preserve, what have we decided and what remains open? |
| Draft recipe | What can we change next? |
| Build attempt | What did we try, and did it succeed? |
| Revision | Which recipe, brief and settings produced these particular images, report and model? |

A build takes a copy of the recipe and brief. Later edits remain in the
draft. A successful build adds a revision. A failed attempt supplies
diagnostics and leaves the previous result available. Until the first
success there is no model revision to show. Updating the brief alone
leaves the recipe's edit status unchanged.

## Looking back and changing direction

Browsing an old revision lets the creator inspect it while leaving the
draft alone. Restoring it changes the working recipe and settings, keeps
the live brief and preserves later revisions. A draft with unbuilt
changes needs a backup before it can be replaced.

Suppose the creator restores revision 1 after building revision 2. The
current baseline is now 1, the highest number is still 2, and the next
successful build becomes revision 3 with parent 1. A live view following
the session reflects the restore. A [scene](SCENES.md) pinned to revision
2 keeps showing that choice.

## Keeping a version for someone else

Saving a selected revision creates an independent workspace. Its first
revision carries the chosen source, recorded brief, settings and results
with a reference to their origin. The full history and any work in
progress remain in the original session.

Someone can review the saved results even when the recipe imports
project code they lack. Rebuilding requires those external inputs again.
For the practical choices around temporary storage, backups and project
dependencies, see the [session guide](../guides/SESSIONS.md).
