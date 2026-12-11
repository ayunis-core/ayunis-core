import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useChatDraft as usePackageChatDraft } from '@/conversation/shared/lib/use-chat-draft';
import type { ChatDraftStorage } from '@/conversation/shared/lib/use-chat-draft';

const drafts = new Map<string, string>();

/** A host storage without change notifications, like one over localStorage. */
const storage: ChatDraftStorage = {
  read: (chatId) => drafts.get(chatId) ?? '',
  write: (chatId, message) => drafts.set(chatId, message),
};

function useChatDraft(chatId: string) {
  return usePackageChatDraft(chatId, storage);
}

describe('useChatDraft', () => {
  beforeEach(() => {
    drafts.clear();
  });

  it('restores an unsent draft when the same chat is mounted again', () => {
    const firstMount = renderHook(() => useChatDraft('thread-1'));

    act(() => firstMount.result.current.setMessage('unfinished prompt'));
    firstMount.unmount();

    const secondMount = renderHook(() => useChatDraft('thread-1'));

    expect(secondMount.result.current.message).toBe('unfinished prompt');
  });

  it('keeps drafts isolated when the mounted input changes chats', () => {
    const { result, rerender } = renderHook(
      ({ chatId }) => useChatDraft(chatId),
      { initialProps: { chatId: 'thread-1' } },
    );

    act(() => result.current.setMessage('first chat prompt'));
    rerender({ chatId: 'thread-2' });

    expect(result.current.message).toBe('');

    act(() => result.current.setMessage('second chat prompt'));
    rerender({ chatId: 'thread-1' });

    expect(result.current.message).toBe('first chat prompt');
  });

  it('removes the stored draft when the input is cleared', () => {
    const firstMount = renderHook(() => useChatDraft('thread-1'));

    act(() => firstMount.result.current.setMessage('sent prompt'));
    act(() => firstMount.result.current.setMessage(''));
    firstMount.unmount();

    const secondMount = renderHook(() => useChatDraft('thread-1'));

    expect(secondMount.result.current.message).toBe('');
    expect(drafts.get('thread-1')).toBe('');
  });
});
