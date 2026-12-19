import type { SandboxSlide } from '@ayunis/artifact-sandbox/srcdoc';

function isSlide(value: unknown): value is SandboxSlide {
  if (typeof value !== 'object' || value === null) return false;
  const { id, code } = value as Record<string, unknown>;
  return typeof id === 'string' && typeof code === 'string';
}

/** A deck version's slides, or null when its content can't be read. */
export function parseDeckSlides(content: string): SandboxSlide[] | null {
  try {
    const slides = (JSON.parse(content) as { slides?: unknown } | null)?.slides;
    return Array.isArray(slides) && slides.every(isSlide) ? slides : null;
  } catch {
    return null;
  }
}
