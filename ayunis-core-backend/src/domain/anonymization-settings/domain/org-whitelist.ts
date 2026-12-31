import { PiiWhitelistEntry } from 'src/common/anonymization/domain/pii-whitelist-entry';
import type { AnonymizationWhitelistEntry } from './anonymization-whitelist-entry.entity';
import type { GlobalAnonymizationWhitelistWord } from './global-anonymization-whitelist-word.entity';
import { toWhitelistEntry } from './global-word-whitelist-entry';

/** Everything exempt in one org: its own rules plus the global words. */
export function orgWhitelist(
  entries: AnonymizationWhitelistEntry[],
  globalWords: GlobalAnonymizationWhitelistWord[],
): PiiWhitelistEntry[] {
  return [
    ...entries.map(
      (entry) => new PiiWhitelistEntry(entry.category, entry.pattern),
    ),
    ...globalWords.map(toWhitelistEntry),
  ];
}
