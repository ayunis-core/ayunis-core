import { splitInlineTokens } from './inline-token';

/**
 * Replaces every `{{speaker:N}}` token with what `nameOf` calls speaker N. Use
 * it where text leaves the rendered view, e.g. the plain-text clipboard.
 */
export function resolveSpeakerTokens(
  text: string,
  nameOf: (speakerNumber: number) => string,
): string {
  return splitInlineTokens(text, ['speaker'])
    .map((part) =>
      part.kind === 'text' ? part.text : nameOf(Number(part.value)),
    )
    .join('');
}

/**
 * Marks the sparkle beside a suggested speaker name. Renderers write the
 * attribute literally; copied HTML leaves the marked node out, so a copy
 * carries only the name.
 */
export const SUGGESTED_SPEAKER_MARKER_ATTRIBUTE =
  'data-suggested-speaker-marker';
