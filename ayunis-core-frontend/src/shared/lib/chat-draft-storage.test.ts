import { beforeEach, describe, expect, it } from 'vitest';
import { readChatDraft, writeChatDraft } from './chat-draft-storage';

describe('chat draft storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('removes the stored draft when the input is cleared', () => {
    writeChatDraft('thread-1', 'sent prompt');
    writeChatDraft('thread-1', '');

    expect(readChatDraft('thread-1')).toBe('');
    expect(window.localStorage).toHaveLength(0);
  });
});
