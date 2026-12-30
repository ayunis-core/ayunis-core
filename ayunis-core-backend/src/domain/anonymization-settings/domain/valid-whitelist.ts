import type { AnonymizationWhitelistEntry } from './anonymization-whitelist-entry.entity';
import {
  DuplicateCategoryError,
  InvalidPatternError,
} from './anonymization-settings.errors';
import { validatePattern } from './validate-pattern';

/** At most one rule per category, and every pattern must be valid and safe. */
export function assertValidWhitelist(
  entries: Pick<AnonymizationWhitelistEntry, 'category' | 'pattern'>[],
): void {
  const seen = new Set<string>();
  for (const entry of entries) {
    if (seen.has(entry.category)) {
      throw new DuplicateCategoryError(entry.category);
    }
    seen.add(entry.category);

    if (entry.pattern !== null) {
      const validationError = validatePattern(entry.pattern);
      if (validationError) {
        throw new InvalidPatternError(entry.category, validationError);
      }
    }
  }
}
