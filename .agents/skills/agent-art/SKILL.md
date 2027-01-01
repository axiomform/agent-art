---
name: agent-art
description: Draw editable 2D graphics and icons in Python or build, revise and review 3D models and scenes with Blender. Use for transparent PNGs, GLB previews, creative sessions, scene layout, measurements and comparisons (二维绘制、图标、三维建模、场景组装、视觉审查).
---

# agent-art

Use PowerShell 7. Select the CLI from the checkout that contains this skill.
From a host root with agent-art in `Tools/agent-art`, set
`$aa = (Resolve-Path -LiteralPath './Tools/agent-art/scripts/agent-art.ps1').Path`.
From the agent-art root, set `$aa = './scripts/agent-art.ps1'`.

Choose the engine from the intended deliverable. Read the corresponding
workflow before invoking the CLI. Only run trusted Python recipes and imports.

- [2D drawings](references/2d/workflows.md) use `& $aa 2d` to draw a
  transparent PNG and review it against a dark background.
- [3D models and scenes](references/3d/workflows.md) use `& $aa 3d` for
  modeling, creative sessions, GLB output and interactive or offline review.

Keep source, outputs and runtime settings separate for each engine.
For a setup check use the chosen engine's `doctor -Json`. Read `ok` and
`agentart.engine_root` to locate that engine's API. Preserve user edits
and publish to the host only when requested.
