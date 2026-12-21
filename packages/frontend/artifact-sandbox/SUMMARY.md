# Artifact sandbox

`@ayunis/artifact-sandbox` is the runtime that renders a JSX artifact, or a
deck of slides, inside the preview iframe. Vite builds it into one classic script,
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
  connections. It has no `'unsafe-eval'`. The island holds the JSX source,
  or, for a deck (`buildSandboxSrcdoc({ slides })`), the ordered
  `{ id, code }` slides.
- `./runtime` reads the data island, compiles the source with sucrase (`jsx`
  and `imports`), runs it as an inline `<script>`, and mounts the default
  export or, for older artifacts, a top-level `App`. `require` resolves only
  `react`, `recharts`, `lucide-react`, `@xyflow/react` (React Flow 12, the API
  models know) and `@ayunis/ui`; other imports fail with an error that names
  the allowed modules. A stylesheet import of an allowed library resolves to
  nothing, because its CSS is already loaded.
- Deck mode (`src/deck/`): each slide is compiled on its own, and its
  factory is parsed with acorn, because sucrase accepts code the browser
  rejects (a `const` declared twice). A slide that fails there shows its
  error, and the others still run. The runnable slides then run from one
  inline script, the only one the lock below lets run, and a slide whose
  module throws fails on its own. Each slide renders under its own error
  boundary on a fixed 1280 × 720 px stage (`SLIDE_WIDTH` × `SLIDE_HEIGHT`,
  PowerPoint's 16:9 at 96 dpi). Without a `viewer` in the data island the
  slides stand one below the other, scaled to the frame's width, all
  rendered, as `check_artifact` needs. With `viewer`
  (`buildSandboxSrcdoc({ slides, viewer: { slideId, presenting } })`), the
  frame is the deck's viewer (`src/deck/viewer.tsx`): thumbnails, small
  live copies of the slides, in a rail on the left, and the current slide
  letterboxed in the rest; presenting, the current slide alone on black.
  Only the current slide and its neighbours mount on the main stage (and
  stay once shown); a thumbnail renders once it comes within a rail's
  height of the visible part, one per task, the closest first, and none
  while the rail scrolls, so scrolling stays smooth. The app decides which
  slide is current and sends `deck-view`; a click on a thumbnail and the
  keys (arrows, Page Up/Down, space, Home/End, Escape while presenting;
  `deckKeyAction`, which the app shares) only ask with `deck-navigate`.
  Main-stage slides keep `[data-slide-id]` and `slide-stage`, so
  `export-png` with a `slideId` finds the current slide; thumbnails carry
  `data-thumbnail-id`. A slide may import what a JSX artifact may,
  plus `@ayunis/slides`. A slide keeps its light design when the app is
  dark: the stage carries `theme-core`, which restores the light theme
  variables, and the `dark:` variant skips the stage's content.
- `@ayunis/slides` (`src/slides/`): `Slide` and the layouts `TitleSlide`,
  `SectionSlide`, `AgendaSlide` (numbered parts, one highlighted),
  `KeyFiguresSlide` (two to four numbers on cards), `ChartSlide` (a chart
  with takeaways beside it), `ContentSlide`, `ColumnsSlide` (two or three
  columns on cards) and `ImageTextSlide`; `SlideChart` (bar, column, line,
  area, pie, doughnut with recharts, from rows or a `useData` result, with
  optional axis titles; pies run clockwise from 12 o'clock, as PowerPoint
  draws them); `Shape` (rect, roundRect, ellipse, line, arrow); `SlideImage`
  (and `ImageTextSlide`), which shows an image bound to the deck by its name
  (`fit` cover or contain), an empty box while the images load and a
  placeholder naming it when the deck has none of that name; `useData` and
  `DataState`. The layouts put a heading under an accent bar and centre
  their content in the space below it. Their decoration (accent bars,
  cards, bands, number circles) is made of elements with solid fills, so the
  PowerPoint export keeps it as native shapes. The Ayunis default design is
  one `SlideDesign` (`slides/design.ts`) of colours, fonts, sizes and
  spacing that the stage sets as `--slide-*` variables, so another design
  can replace it. Its sizes are for projection: body text 32 px (24 pt),
  table and chart text 24 px (18 pt). The font is not decided yet; the
  default is the app's system font stack. Plain headings, paragraphs, lists
  and tables are styled by the stage (`styles/slides.css`), and
  `text-slide-<colour>` classes give the design's colours. recharts measures
  with getBoundingClientRect, which returns scaled-down sizes on a stage
  scaled to its frame, so `SlideChart` computes its y-axis width itself
  (`axis-width.ts`) and draws its legend in HTML (`chart-legend.tsx`).
- `@ayunis/ui` here is the kit in `src/kit/`: a curated re-export of
  `packages/frontend/ui` components plus `KpiCard`, `DataState` and `useData`.
  `packages/frontend/ui` itself is unchanged.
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
  the `packages/frontend/ui` theme, the kit's classes and React Flow's CSS in the Ayunis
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
  `jsx-data-request`, and `export-png-result` in answer to `export-png`. In
  deck mode, every slide sends its own `jsx-ready` or `jsx-error` with its
  `slideId`; an error no slide can be named for (a timer, say) comes
  without one, and no error covers the whole deck; each copy of a slide
  (thumbnail and main stage) reports. A JSX artifact's messages have no
  `slideId`. A deck's images arrive as `deck-images` (`{ images: [{ name,
  src }] }`, `src` a PNG, JPEG or WebP `data:` URL, as the frame's policy
  only loads those, or null when the image is missing), which the app
  sends with `jsx-data` in answer to `jsx-data-request`, so
  `src/images/listen.ts` listens before that request goes out; anything
  else, SVG included, counts as missing. A slide's `jsx-ready` waits for
  the images too and names the images it showed none for in
  `unavailableImages`. The deck viewer sends `deck-navigate` (`{ slideId }`,
  `{ step }` or `{ exit: true }`). It accepts `export-png`,
  `jsx-color-scheme`, `jsx-data`, `deck-images`, `deck-measure`,
  `deck-describe` and `deck-view` only from the app's origin. `export-png` exports the page at `pixelRatio`
  (default 2); with `maxHeight`, as the app's `check_artifact` asks, the
  image covers at least the viewport, so a failed render shows its error,
  and at most `maxHeight`. With a `slideId`, it exports that slide's stage
  at 1280 × 720 times `pixelRatio`, whatever scale the deck shows it at, and
  the result names the slide. In deck mode, `deck-measure` is answered with
  `deck-measure-result` once the fonts have loaded (`src/deck/measure-slides.ts`):
  per rendered slide, the text and graphics that reach past the stage (with
  how far past each edge) and the boxes too small for their text (the text's
  start, the box's size, how far the text reaches past it and whether the
  box clips it), measured in stage pixels; text in SVG (chart labels) and
  hidden text don't count, nor does a box text leaves only upwards or to the
  left without being clipped. Each layout also lists the parts the
  PowerPoint export would draw as pictures (`drawn`, AYC-2634: the export's
  walk without the drawing, `src/deck/describe/drawn-parts.ts`), by kind (a
  chart drawn with recharts, a `SlideChart` the export draws, a React
  Flow diagram, an icon, another SVG, a canvas, embedded content, a box with
  an effect or one that cuts off its content, a gradient, background image
  or shadow) and, for boxes, the start of their text.
- For the PowerPoint export (AYC-2633), `deck-describe` (`{ slideId }`) is
  answered with `deck-describe-result` (`{ slideId, slide }` or
  `{ slideId, error }`, types in `src/slide-description.ts`): the slide's
  stage described as PowerPoint objects in painting order
  (`src/deck/describe/`), in stage pixels. Text blocks become text boxes
  with formatted runs (font, size, weight, italic, underline, colour,
  highlight, letter spacing), alignment, line height and where the text
  sits in its box; a box's solid fill and borders become its shape (equal
  borders its outline, a border on fewer sides a bar of its own), with its
  text when the text is all it holds; simple lists (items of text, also in
  plain blocks, each line of an item a line of its paragraph) become one
  text box of bulleted or numbered paragraphs with levels; tables keep
  their column widths, row heights and each cell's text, fill, borders and
  padding; images are native pictures (PNG and JPEG as they are, anything
  else redrawn as PNG; `object-fit: cover` as a crop, with their opacity, a
  50 % radius as an ellipse); Shape lines and arrows are lines; a solid box
  filling the stage first is the slide's background. A `SlideChart`
  (AYC-2634) is a native chart: the kit records each chart's props by its
  element (`slides/chart-registry.ts`), and the description carries its
  type, categories, series with their values (numbers and numeric strings,
  anything else a gap) and colours, stacking, legend, value labels, axis
  titles, and the design's chart font, text, label and grid colours; one
  that is faded (a PowerPoint chart has no opacity), without rows or
  series, or with more than 1000 rows or 50 series is drawn.
  Everything else (SVG such as icons and recharts charts, canvas, the
  missing-image placeholder, filters, rotation, scaling, clip paths, masks,
  blend modes, text shadows, gradient text, a box that cuts off part of its
  content) is drawn whole as a PNG of its place; a gradient, image
  background or box shadow is drawn behind the box's, list's or table's
  content, which stays native. The drawing hides
  everything else on the stage with `visibility` and takes one html-to-image
  picture per pass (backgrounds at 1×, the rest at 2×) to cut the parts
  from, leaving the drawing of native charts out of that picture. Font names are the first named font of the CSS stack (the default
  design's stack names "Segoe UI"); the font itself is not decided yet.
- `./reference` is a dependency-free entry for the backend: the allowed
  modules and the model's reference text with a dashboard (reading a
  dataset with `useData`) and a diagram example (`tsup` builds it to `dist/reference.*`; the backend's `build:deps`
  runs only `build:reference`). For decks it exports `DECK_ALLOWED_MODULES`
  and `DECK_REFERENCE` separately, with an example deck (`DECK_EXAMPLE`).
  `src/reference-examples.test.ts` compiles and renders every example, the
  deck in deck mode, and fails when one imports a name the kit or a library
  doesn't export.

The preview iframe must be `sandbox="allow-scripts"` without
`allow-same-origin`. The app shell's `frame-src` (backend `serve-surfaces.ts`)
additionally limits what any frame on the page may load.
