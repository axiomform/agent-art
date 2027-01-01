# 3D tasks in agent-art

Run the examples from the agent-art root in PowerShell 7. In a host
project, use the [embedded CLI](../../../../DEVELOPMENT.md#embed-agent-art-in-a-project)
and pass paths relative to your working directory or absolute paths.

| What do you have? | Where to start | What you get |
| --- | --- | --- |
| A Python recipe or an idea for one | [Choose a modelling example](CLI.md#try-the-modelling-examples) or [write a recipe](../../API.md#build-a-mesh) | A model you can inspect, render or export |
| A model to revise over time | [Start a session](SESSIONS.md#continue-a-creative-session) or [resume one](SESSIONS.md#resume-in-a-new-process) | An editable draft, a brief and a history of successful builds |
| A GLB, a successful GLB build or a session | [Open the viewer](VIEWER.md) | A local preview with controls for framing and inspection |
| Several assets to place together | [Assemble a scene](SCENES.md#assemble-a-scene), then [edit the layout](SCENES.md#edit-a-layout) | A layout that references the assets by relative path |
| A question about scale or visibility | [Measure a gap](SCENES.md#measure-a-scene) or [set up cameras](SCENES.md#review-a-scene-from-named-cameras) | World coordinates, guides and repeatable viewpoints |
| Two versions to compare | [Compare model revisions](SESSIONS.md#build-compare-and-restore) or [capture the scene before editing](REVIEW.md#capture-a-scene) | Paired images and a report of changes |

[Set up Blender](../../DEVELOPMENT.md#set-up-a-checkout) before building
models. Run only trusted recipes. Blender executes their Python code.
You can view existing exports and compare existing scene captures without
Blender. [CLI capture](REVIEW.md#capture-a-scene) has separate browser
dependencies.

Use the [command index](CLI.md) to look up a command. For a Codex
workflow, see the [agent-art skill](../../../../.agents/skills/agent-art/SKILL.md).
