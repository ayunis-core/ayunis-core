import { SPEECH_TEXT_ATTRIBUTE } from './markdown/speech-text.ts';

/** Marks a rendered node that a copied message leaves out. */
export const COPY_EXCLUDED_ATTRIBUTE = 'data-copy-excluded';

/** For what only decorates or controls: neither copied nor read aloud. */
export const NOT_CONTENT = {
  [COPY_EXCLUDED_ATTRIBUTE]: '',
  [SPEECH_TEXT_ATTRIBUTE]: '',
} as const;
