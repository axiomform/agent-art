# Work in a host project

Read the host's instructions and the relevant art or build scripts. Identify
the conventions that affect this asset, such as icon sizes, palette, units,
axes, scale, cameras and acceptance criteria. Use the host's locations for
editable work, disposable builds, approved references and published assets.

## Use the pinned checkout

Resolve [the CLI](../SKILL.md) from the same embedded copy as this skill.
If missing, follow the host's setup instructions to initialize its recorded
submodule or restore the pinned tools. Never substitute a command on PATH
or another checkout.

For a build environment check, run the selected engine's `doctor -Json`.
Check the exit code, `ok` and `engine`. Confirm `agentart.repository`,
`agentart.entry` and `agentart.skill` identify this copy. Read `API.md`,
`DEVELOPMENT.md` and `examples/` under `agentart.engine_root` as needed.
Resolve host inputs and outputs from the host root or the calling script.
An absolute CLI path does not change the working directory.

## Find what the next build reads

| Request | Where to work |
| --- | --- |
| Change a project asset | Trace the current output to the recipe, generator, template or data the host builds. Edit that source and preserve unrelated work. |
| Try a variation | Use a separate draft and fresh output directory. Keep shared inputs intact. If asked to adopt the result, transfer the selected edits to the maintained source. |
| Create independent artwork | Keep the editable drawing or working model session in a location suited to the requested lifetime. |
| Review existing work | Inspect the supplied artifacts and preserve the source and any live edits. No build probe is needed to review existing images or models. |

For a project change, run the host's build from the maintained inputs and
inspect the regenerated asset against the brief. Use a preview or staging
target if the usual build also publishes. If the host build is unavailable,
state which output you checked and what remains unverified.

Give the next editor the source location, dependencies, working directory
and exact rebuild command or host target. Distinguish trial outputs from
assets the project now uses. Publish only when requested.
