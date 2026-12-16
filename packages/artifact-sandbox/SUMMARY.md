# Artifact sandbox

`@ayunis/artifact-sandbox` is the runtime that renders a JSX artifact inside
the preview iframe. Vite builds it into one classic script,
`dist/artifact-sandbox.js`, bundling React, sucrase, `@tailwindcss/browser`
and html-to-image. The app serves that file itself: the frontend imports it
with `?url` and nothing is loaded from a CDN.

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
  `react`; other imports fail with an error that names the allowed modules.
- Before the code runs, the runtime removes the WebRTC constructors, which no
  CSP directive covers in shipping browsers, and adds a second policy that lets
  only the artifact's own inline script run. Frames the code creates inherit
  that policy, so they cannot run script with fresh WebRTC constructors.
- The runtime talks to the app through `postMessage` addressed to the app's
  origin: `jsx-ready` after the first commit, `jsx-error` with a message, and
  `export-png-result` in answer to `export-png`.

The preview iframe must be `sandbox="allow-scripts"` without
`allow-same-origin`. The app shell's `frame-src` (backend `serve-surfaces.ts`)
additionally limits what any frame on the page may load.
