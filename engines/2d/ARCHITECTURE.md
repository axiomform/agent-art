# 2D engine architecture

The [CLI](scripts/cli.ps1) selects a command and resolves the caller's
paths. [Setup](scripts/setup.ps1) and [runtime selection](scripts/runtime.ps1)
own the checkout's virtual environment and dependency cache. Each command
starts a fresh interpreter in isolated mode with bytecode writes disabled.

## From a recipe to pixels

1. The [runner](scripts/run.py) places the engine source first on the
   Python import path and the recipe directory second. It executes the
   trusted module and calls the selected zero-argument function once.
   Recipes have the same file access as the user.
2. A [Canvas](src/agentart/drawing.py) records geometry and RGBA colors
   in paint order. It owns the square design space. It has no knowledge
   of output paths, review backgrounds or the pixel resolution.
3. The [renderer](src/agentart/rendering.py) maps the upward Y axis to
   image rows, composites translucent shapes and reduces the sampled
   image to the requested size. The resulting straight-alpha image is
   the basis for both preview and export.

## Publication

The runner rejects a fully transparent drawing. It stages the transparent
PNG and any review image in a temporary directory under the destination.
It replaces each output individually, then publishes the
[report](API.md#preview-and-export) last. Check the command result before
using its files. Only the current report lists the images for that run.

The recipe and imported helpers remain the author's editable source.
Builds have no persistent session or live viewer. Use separate output
directories to preserve comparisons. See [testing](TESTING.md) for the
observable behavior at the pixel and process boundaries.
