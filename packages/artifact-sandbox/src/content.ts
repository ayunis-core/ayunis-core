import { SOURCE_ELEMENT_ID, type SandboxSlide } from './protocol';

export type SandboxContent =
  | { readonly mode: 'jsx'; readonly source: string }
  | { readonly mode: 'deck'; readonly slides: readonly SandboxSlide[] };

function isSlide(value: unknown): value is SandboxSlide {
  if (typeof value !== 'object' || value === null) return false;
  const { id, code } = value as Record<string, unknown>;
  return typeof id === 'string' && typeof code === 'string';
}

/** The data island holds a JSX module's source, or `{ slides }` for a deck. */
export function parseContent(
  island: string | null | undefined,
): SandboxContent {
  const value: unknown = island ? JSON.parse(island) : '';
  if (typeof value === 'string') return { mode: 'jsx', source: value };
  const slides = (value as { slides?: unknown } | null)?.slides;
  if (Array.isArray(slides) && slides.every(isSlide)) {
    return { mode: 'deck', slides };
  }
  throw new Error('The sandbox received neither JSX source nor slides.');
}

export function readContent(): SandboxContent {
  return parseContent(document.getElementById(SOURCE_ELEMENT_ID)?.textContent);
}
