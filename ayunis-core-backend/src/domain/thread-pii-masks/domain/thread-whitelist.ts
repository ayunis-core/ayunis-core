import { PiiWhitelistEntry } from 'src/common/anonymization/domain/pii-whitelist-entry';
import type { ThreadPiiMask } from './thread-pii-mask.entity';

/**
 * Everything exempt in one thread: what its org exempts plus the values that
 * were manually unmasked in the thread.
 */
export function threadWhitelist(
  orgWhitelist: PiiWhitelistEntry[],
  masks: ThreadPiiMask[],
): PiiWhitelistEntry[] {
  return [
    ...orgWhitelist,
    ...masks.filter((mask) => mask.unmasked).map(toUnmaskedWhitelistEntry),
  ];
}

/**
 * Turns a manually unmasked mask into a thread-scoped whitelist entry, so the
 * exact value (case-insensitive, like all whitelist matching) is no longer
 * re-masked when it reappears in this thread.
 */
function toUnmaskedWhitelistEntry(mask: ThreadPiiMask): PiiWhitelistEntry {
  return new PiiWhitelistEntry(mask.category, escapeRegExp(mask.value));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
