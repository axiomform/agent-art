# Verify agent-art

Run PowerShell 7 from the checkout root. [Set up](DEVELOPMENT.md) only
the engine being tested. Use disposable outputs and sessions.

| Change | Command | Coverage |
| --- | --- | --- |
| Drawing engine | `./scripts/verify.ps1 -Engine 2d` | [Pixel and recipe tests](engines/2d/TESTING.md) |
| Modeling engine | `./scripts/verify.ps1 -Engine 3d` | [3D suite](engines/3d/TESTING.md), including exports, sessions and viewer service |
| Browser source | `npm test --prefix engines/3d/viewer` | [Viewer checks and bundle rebuild](engines/3d/viewer/DEVELOPMENT.md) |
| Rendered scene or capture | `./scripts/verify.ps1 -Engine 3d -Capture` | 3D suite plus a headless browser |
| Routing only | `pwsh -File tests/test_dispatch.ps1` | Selector, argument forwarding, exit codes and output with disposable CLI scripts |
| Engine boundaries | `./scripts/verify.ps1 -Isolation` | [Isolation](#isolation) after both setups |
| All default suites | `./scripts/verify.ps1 -All` | Both engines and isolation. Node, browser capture and external host checks remain separate. |

## Isolation

The engine setup tests create disposable embedded copies using the root
scripts and skill. The [2D copy](engines/2d/tests/test_setup.ps1) installs
from cached wheels, checks the selected interpreter and compares the
transparent PNG bytes from preview and export.
The [3D copy](engines/3d/tests/test_setup.ps1) configures the selected
Blender executable, builds a model and starts its own viewer. Neither
copy has the other engine's source tree or build directory. Both default
engine suites include their own setup test. The [parallel check](tests/test_isolation.ps1)
builds same-named recipes in one checkout and verifies the import order
and separate output directories.

When changing shared documentation, follow the
[documentation review](.agents/skills/development-docs/SKILL.md#review-a-change).
Check links, headings, example paths and command arguments in both routes.

## Check the embedded skill

Start at a disposable [host root](DEVELOPMENT.md#embed-agent-art-in-a-project)
and follow the embedded [skill](.agents/skills/agent-art/SKILL.md) for the
task under test. Use the host's working directory throughout.

| Task | Observable result |
| --- | --- |
| Draw a bundled example with a different `crystal.py` in the host root | The 2D workflow renders the selected engine's example. |
| Deliver a drawing with a sibling helper and a non-default entry | Rebuild the delivered copy in a separate directory with the recorded entry and size. Both transparent PNGs match. |
| Revise a host model | The host build reproduces the edit from its maintained inputs. The one-off report locates the sheet and four views. |
| Save and rebuild a model with host imports | The copy starts unbound at R1. Rebinding builds R2 in the copy with absolute paths to the sheet and four views. The original keeps its current and latest revisions. |
| Capture a scene without a Blender build | Install missing capture dependencies in the embedded viewer. Verify the requested camera images and that the host's Node dependencies stayed untouched. |
