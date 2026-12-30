import type { GlobalAnonymizationWhitelistWord } from './global-anonymization-whitelist-word.entity';

/** Drops empty words and repeats of the same key; the first casing wins. */
export function distinctWords(
  words: GlobalAnonymizationWhitelistWord[],
): GlobalAnonymizationWhitelistWord[] {
  const seen = new Set<string>();
  return words.filter(({ key }) => {
    if (key.length === 0 || seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}
