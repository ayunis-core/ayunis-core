import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  rememberChatItem,
  startedChatItemKey,
} from '@/features/outlook-tools/lib/chat-items';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe(startedChatItemKey.name, () => {
  it('keeps the email of this pane’s latest run when storing it failed', () => {
    rememberChatItem('thread-1', 'read:internet:<a@e2e.local>');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });

    rememberChatItem('thread-1', 'read:internet:<b@e2e.local>');

    expect(startedChatItemKey('thread-1')).toBe('read:internet:<b@e2e.local>');
  });
});
