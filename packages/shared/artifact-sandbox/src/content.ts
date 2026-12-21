import {
  SOURCE_ELEMENT_ID,
  type DeckViewState,
  type SandboxSlide,
} from './protocol';

export type SandboxContent =
  | { readonly mode: 'jsx'; readonly source: string }
  | {
      readonly mode: 'deck';
      readonly slides: readonly SandboxSlide[];
      /** The viewer's first state; null renders every slide, as a check needs. */
      readonly viewer: DeckViewState | null;
    };

function isSlide(value: unknown): value is SandboxSlide {
  if (typeof value !== 'object' || value === null) return false;
  const { id, code } = value as Record<string, unknown>;
  return typeof id === 'string' && typeof code === 'string';
}

export function parseDeckView(value: unknown): DeckViewState | null {
  if (typeof value !== 'object' || value === null) return null;
  const { slideId, presenting } = value as Record<string, unknown>;
  if (slideId !== null && typeof slideId !== 'string') return null;
  if (typeof presenting !== 'boolean') return null;
  return { slideId, presenting };
}

/**
 * The data island holds a JSX module's source, or `{ slides }` for a deck,
 * with `viewer` when the deck is shown in the viewer.
 */
export function parseContent(
  island: string | null | undefined,
): SandboxContent {
  const value: unknown = island ? JSON.parse(island) : '';
  if (typeof value === 'string') return { mode: 'jsx', source: value };
  const { slides, viewer } = (value ?? {}) as {
    slides?: unknown;
    viewer?: unknown;
  };
  if (Array.isArray(slides) && slides.every(isSlide)) {
    return { mode: 'deck', slides, viewer: parseDeckView(viewer) };
  }
  throw new Error('The sandbox received neither JSX source nor slides.');
}

export function readContent(): SandboxContent {
  return parseContent(document.getElementById(SOURCE_ELEMENT_ID)?.textContent);
}
