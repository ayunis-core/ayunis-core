export type WordReadErrorCode =
  'empty' | 'too_large' | 'unavailable' | 'invalid_target';

export class WordReadError extends Error {
  constructor(readonly code: WordReadErrorCode) {
    super(code);
  }
}
