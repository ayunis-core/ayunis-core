import {
  SANDBOX_FRAME_TEST_ID,
  SOURCE_ELEMENT_ID,
  type ColorScheme,
  type DeckViewState,
  type SandboxSlide,
} from './protocol';

/**
 * One JSX module, or a deck: the ordered slides, each on its own stage. With
 * `viewer`, the deck shows the current slide beside its thumbnails and
 * renders only the slides near what is visible; without it, every slide
 * renders one below the other, as a check needs.
 */
type SandboxContent =
  | {
      readonly source: string;
      readonly slides?: never;
      readonly viewer?: never;
    }
  | {
      readonly slides: readonly SandboxSlide[];
      readonly viewer?: DeckViewState;
      readonly source?: never;
    };

type SandboxDocumentInput = SandboxContent & {
  /** Absolute URL of the built runtime script, served by the app itself. */
  readonly runtimeUrl: string;
  /** The app's mode when the preview starts; later changes arrive by message. */
  readonly colorScheme: ColorScheme;
  /** The app's language, for the runtime's own texts such as data placeholders. */
  readonly language: string;
};

/**
 * Escaping every `<` as `\u003c` keeps `</script` and `<!--` out of the data
 * island; `JSON.parse` on the read side restores the exact source.
 */
function encodeForDataIsland(input: unknown): string {
  return JSON.stringify(input).replace(/</g, '\\u003c');
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

function contentSecurityPolicy(appOrigin: string): string {
  return [
    "default-src 'none'",
    `script-src ${appOrigin} 'unsafe-inline'`,
    `style-src ${appOrigin} 'unsafe-inline'`,
    `font-src ${appOrigin}`,
    'img-src data: blob:',
    "connect-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
}

function islandContent(content: SandboxContent): unknown {
  if (content.slides === undefined) return content.source;
  const slides = content.slides.map(({ id, code }) => ({ id, code }));
  if (content.viewer === undefined) return { slides };
  const { slideId, presenting } = content.viewer;
  return { slides, viewer: { slideId, presenting } };
}

function sandboxDocument({
  runtimeUrl,
  colorScheme,
  language,
  ...content
}: SandboxDocumentInput): string {
  const runtime = new URL(runtimeUrl);
  return `<!doctype html>
<html lang="${escapeAttribute(language)}" class="${colorScheme === 'dark' ? 'dark' : 'light'}">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(runtime.origin)}" />
</head>
<body>
<script type="application/json" id="${SOURCE_ELEMENT_ID}">${encodeForDataIsland(islandContent(content))}</script>
<script src="${escapeAttribute(runtime.href)}"></script>
</body>
</html>`;
}

/**
 * Builds the document for the preview iframe, which must be
 * `sandbox="allow-scripts"` without `allow-same-origin`: the opaque origin
 * keeps the code away from the app's cookies, storage and DOM.
 *
 * The artifact runs one frame deeper, inside a script-less wrapper. A frame's
 * navigation is checked against its parent's `frame-src`, so the wrapper's
 * `frame-src 'none'` keeps the code from navigating its own frame anywhere,
 * including to the video hosts the app itself may frame. The sandboxed code
 * cannot navigate the wrapper.
 */
export function buildSandboxSrcdoc(input: SandboxDocumentInput): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="frame-src 'none'" />
<style>html, body { margin: 0; height: 100%; overflow: hidden; } iframe { display: block; width: 100%; height: 100%; border: 0; }</style>
</head>
<body>
<iframe sandbox="allow-scripts" data-testid="${SANDBOX_FRAME_TEST_ID}" srcdoc="${escapeAttribute(sandboxDocument(input))}"></iframe>
</body>
</html>`;
}

/**
 * The window the artifact runs in, inside the preview iframe's wrapper, or
 * null while the wrapper has not created it yet.
 *
 * The wrapper is cross-origin to the app: reading a frame index it doesn't
 * have throws a SecurityError, while `length` is always readable.
 */
export function sandboxWindow(
  preview: HTMLIFrameElement | null,
): Window | null {
  const wrapper = preview?.contentWindow;
  if (!wrapper || wrapper.length === 0) return null;
  return wrapper.frames[0] ?? null;
}

export { deckKeyAction, isTypingTarget, type DeckKeyAction } from './deck/keys';
export {
  DRAWN_PART_KINDS,
  SandboxMessageType,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
  type ColorScheme,
  type DeckNavigation,
  type DeckStep,
  type DeckViewState,
  type DrawnPartKind,
  type LayoutEdges,
  type SandboxDataset,
  type SandboxImage,
  type SandboxSlide,
  type SlideBoxOverflow,
  type SlideDrawnPart,
  type SlideLayout,
} from './protocol';
export type * from './slide-description';
