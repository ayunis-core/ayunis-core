# Artifact sandbox

`@ayunis/artifact-sandbox` is the runtime that renders a JSX artifact inside
the preview iframe. Vite builds it into one classic script,
`dist/artifact-sandbox.js`, bundling React, sucrase, `@tailwindcss/browser`,
html-to-image and the libraries an artifact may import. The app serves that
file itself: the frontend imports it with `?url` and nothing is loaded from a
CDN.

- `./srcdoc` builds the preview iframe's document: a script-less wrapper with
  `frame-src 'none'` around a second sandboxed frame. A frame's navigation is
  checked against its parent's policy, so the artifact cannot navigate its
  frame anywhere, not even to the video hosts the app may frame.
  `sandboxWindow` returns that inner window for the app's messages. The inner
  document holds a Content Security Policy, the artifact source in a
  non-executing JSON data island, and a `<script src>` for the runtime. The policy allows scripts and styles only from the app origin
  plus `'unsafe-inline'`, images only from `data:`/`blob:`, and no
  connections. It has no `'unsafe-eval'`.
- `./runtime` reads the data island, compiles the source with sucrase (`jsx`
  and `imports`), runs it as an inline `<script>`, and mounts the default
  export or, for older artifacts, a top-level `App`. `require` resolves only
  `react`, `recharts`, `lucide-react`, `@xyflow/react` (React Flow 12, the API
  models know) and `@ayunis/ui`; other imports fail with an error that names
  the allowed modules. A stylesheet import of an allowed library resolves to
  nothing, because its CSS is already loaded.
- `@ayunis/ui` here is the kit in `src/kit/`: a curated re-export of
  `packages/ui` components plus `KpiCard`, `DataState` and `useData`.
  `packages/ui` itself is unchanged.
- Datasets (`src/data/`): the app fetches `GET /artifacts/:id/data` for the
  shown version and posts it as `jsx-data`; the sandbox never fetches. The
  runtime asks with `jsx-data-request` once it listens, so data the app had
  earlier is not lost, and takes `jsx-data` only from the app's origin.
  `useData(name)` returns `{ status, columns, rows }` with rows keyed by
  column name; `loading` until the app answers, then `ready` or
  `unavailable` (also for a name the app didn't send), with empty rows
  unless ready. `DataState` and `KpiCard`'s `data` show a placeholder,
  labelled in the app's language (`lang` on the inner `<html>`), instead.
  Errors before the data arrives (render, effects, and uncaught errors
  such as timers) don't count, and the component is mounted afresh with
  the data, so code that assumes rows or initialises state from them still
  works.
- Styles: `src/styles/sandbox.css` is compiled at build time (Tailwind with
  the `packages/ui` theme, the kit's classes and React Flow's CSS in the Ayunis
  tokens) and inlined into the script. `@tailwindcss/browser` gets the same
  theme and compiles only the classes the artifact writes. The preview starts
  in the app's light or dark mode (a class on the inner `<html>`) and follows
  later changes through `jsx-color-scheme` messages.
- Before the code runs, the runtime removes the WebRTC constructors, which no
  CSP directive covers in shipping browsers, and adds a second policy that lets
  only the artifact's own inline script run. Frames the code creates inherit
  that policy, so they cannot run script with fresh WebRTC constructors.
- The runtime talks to the app through `postMessage` addressed to the app's
  origin: `jsx-ready` after the first commit that has the data (so an export
  or a check sees it) with `unavailableDatasets`, the names that render read
  with `useData` and got no rows for, `jsx-error` with a message,
  `jsx-data-request`, and `export-png-result` in answer to `export-png`. It
  accepts `export-png`, `jsx-color-scheme` and `jsx-data` only from the app's
  origin. `export-png` exports the page at `pixelRatio` (default 2); with
  `maxHeight`, as the app's `check_artifact` asks, the image covers at least
  the viewport, so a failed render shows its error, and at most `maxHeight`.
- `./reference` is a dependency-free entry for the backend: the allowed
  modules and the model's reference text with a dashboard (reading a
  dataset with `useData`) and a diagram example (`tsup` builds it to `dist/reference.*`; the backend's `build:deps`
  runs only `build:reference`). `src/reference-examples.test.ts` compiles and
  renders every example and fails when one imports a name the kit or a
  library doesn't export.

The preview iframe must be `sandbox="allow-scripts"` without
`allow-same-origin`. The app shell's `frame-src` (backend `serve-surfaces.ts`)
additionally limits what any frame on the page may load.
