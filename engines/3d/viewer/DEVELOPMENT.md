# Develop the viewer

Run these commands in PowerShell 7 at the **repository root**. To open an
existing model in the shipped viewer, see [viewer controls](../docs/guides/VIEWER.md).
For a source change, find the relevant boundary in the
[browser architecture](ARCHITECTURE.md) or [service architecture](../scripts/viewer/ARCHITECTURE.md).

## Pick the build step

- The service reads [HTML](index.html) and [CSS](style.css) directly.
  Open a fresh viewer URL after editing them.
- For [TypeScript](src/main.ts) or dependency changes, use Node.js 22.14+
  and npm. Install from the [lockfile](package-lock.json) when starting
  or when dependencies change. Run the tests and rebuild the checked-in
  [`engines/3d/viewer/dist/viewer.js.gz`](dist/viewer.js.gz) before testing the browser.
- [Headless capture](capture.mjs) runs under Node.js. For capture alone,
  `npm ci --prefix engines/3d/viewer --omit=dev` installs the runtime dependencies.
  Use the full install for development.

```powershell
npm ci --prefix engines/3d/viewer
npm test --prefix engines/3d/viewer
npm run build --prefix engines/3d/viewer
```

The [build](package.json) type-checks the source, then [Vite](vite.config.js)
packs a single offline script with Three.js, fflate and their MIT licenses.
Review the bundle change with its sources. Run `view` again to obtain a
URL for the new viewer build. Protect pending edits before closing an old tab.

## Exercise the shipped bundle

```powershell
pwsh -File engines/3d/tests/test_viewer.ps1
pwsh -File engines/3d/tests/test_capture.ps1
```

The first command checks the local service with real builds and needs
[Blender setup](../DEVELOPMENT.md#set-up-a-checkout). The second uses a
generated GLB, Playwright Core and a WebGL 2 browser on Windows. See
[capture setup](../docs/guides/REVIEW.md#capture-a-scene) for browser
selection and [test scenarios](../TESTING.md#browser-and-capture) for
expected results. Node unit tests run separately from these commands.
