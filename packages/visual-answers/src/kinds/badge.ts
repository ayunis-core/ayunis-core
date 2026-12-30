import { oneOf, type BuildVisual } from '#/directive.ts';
import { visual } from '#/nodes.ts';
import { VISUAL_TONES } from '#/vocabulary.ts';

export const badge: BuildVisual = ({ label, attributes }) =>
  label
    ? [
        visual(
          'visual-badge',
          { tone: oneOf(VISUAL_TONES, attributes.tone) ?? 'neutral' },
          label,
        ),
      ]
    : [];
