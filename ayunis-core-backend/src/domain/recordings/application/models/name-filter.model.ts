const WORD = /[\p{L}\p{M}\p{N}]+/gu;
const NUMBER = /^\d+$/;

function wordsOf(text: string): string[] {
  return text.normalize('NFC').toLowerCase().match(WORD) ?? [];
}

/**
 * Finds names by whole words, ignoring case: every word of the filter must be
 * a word of the name, so "Benner" matches "Daniel Benner" but "Dan" does not,
 * and "Speaker 1" does not match "Speaker 12".
 */
export class NameFilter {
  private readonly words: string[];

  constructor(filter: string) {
    this.words = wordsOf(filter);
  }

  matches(name: string): boolean {
    const words = new Set(wordsOf(name));
    return this.words.every((word) => words.has(word));
  }

  /**
   * Whether the filter may match an unnamed speaker, called "Speaker N".
   * When it cannot, finding a speaker needs only the names given.
   */
  mayMatchUnnamedSpeaker(): boolean {
    return this.words.every((word) => word === 'speaker' || NUMBER.test(word));
  }
}
