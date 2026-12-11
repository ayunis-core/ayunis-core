import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PaneChatNavigation } from '@/features/outlook-mail/lib/follow-outlook-item';
import { createItemChats } from '@/features/outlook-mail/lib/item-chats';
import { startPaneItemChats } from '@/features/outlook-mail/lib/pane-item-chats';

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal('Office', {
    onReady: () => Promise.resolve(),
    EventType: { ItemChanged: 'itemChanged' },
    context: {
      mailbox: {
        item: { itemId: 'mail-a', displayReplyForm: vi.fn() },
        addHandlerAsync: vi.fn(),
        removeHandlerAsync: vi.fn(),
      },
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe(startPaneItemChats.name, () => {
  it('restores the saved chat when a create fails after superseding its lookup', async () => {
    let resolveSavedChat!: (exists: boolean) => void;
    const savedChat = new Promise<boolean>((resolve) => {
      resolveSavedChat = resolve;
    });
    const chatExists = vi.fn(() => savedChat);
    const navigation = {
      openThread: vi.fn(),
      startNewChat: vi.fn(),
      onThreadOpening: () => () => undefined,
      onThreadOpened: () => () => undefined,
    } satisfies PaneChatNavigation;
    const chats = createItemChats('user-a');
    chats.remember('read:mail-a', 'saved-chat');
    const pane = startPaneItemChats(navigation, chatExists, 'user-a');
    try {
      await vi.waitFor(() =>
        expect(chatExists).toHaveBeenCalledWith('saved-chat'),
      );
      const finishCreation = pane.onThreadCreating();
      resolveSavedChat(true);
      await savedChat;
      expect(navigation.openThread).not.toHaveBeenCalled();

      finishCreation();
      await vi.waitFor(() =>
        expect(navigation.openThread).toHaveBeenCalledExactlyOnceWith(
          'saved-chat',
        ),
      );
      expect(chats.chatFor('read:mail-a')).toBe('saved-chat');
    } finally {
      pane.stop();
    }
  });
});
