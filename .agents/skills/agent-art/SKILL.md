---
name: agent-art
description: Create or revise project art from Python recipes, draw transparent 2D PNGs, build 3D models with Blender or assemble and review scenes. Use for icons, GLB previews, creative sessions, scene layout, measurements and comparisons (二维绘制、图标、三维建模、场景组装、视觉审查).
---

# agent-art

Use PowerShell 7 and the CLI from the checkout that contains this skill.
In a host project, [identify the source and build target](references/projects.md).
From the host root, adjust the following path to the actual embedded location.

```powershell
$aa = (Resolve-Path -LiteralPath './Tools/agent-art/scripts/agent-art.ps1' -ErrorAction Stop).Path
```

From the agent-art root instead, use
`$aa = (Resolve-Path -LiteralPath './scripts/agent-art.ps1' -ErrorAction Stop).Path`.
Read the workflow for the requested deliverable before invoking the CLI.

- [2D drawings](references/2d/workflows.md) use `& $aa 2d` to draw a
  transparent PNG and review it against a dark background.
- [3D models and scenes](references/3d/workflows.md) use `& $aa 3d` for
  modeling, creative sessions, GLB output and interactive or offline review.

Only run trusted Python recipes and imports. Keep source, outputs and
runtime settings separate for each engine. Preserve user edits and
publish to the host only when requested.
