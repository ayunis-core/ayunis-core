import type { ChatEvents } from '@/shared/config/chat-config';
import {
  currentOutlookItemKey,
  currentOutlookLegacyReadKey,
  currentOutlookReplySourceKey,
  isReadItemKey,
  rememberChatItem,
  notifyOutlookItemChanged,
} from '@/features/outlook-mail/tools/outlook-tools/index';
import {
  followOutlookItem,
  type PaneChatNavigation,
} from '@/features/outlook-mail/lib/follow-outlook-item';
import {
  createItemChats,
  type ItemChats,
} from '@/features/outlook-mail/lib/item-chats';
import { officeReady } from '@/shared/office/office';

function watchOutlookItem(listener: () => void): () => void {
  try {
    const { mailbox } = Office.context;
    const event = Office.EventType.ItemChanged;
    let listening = true;
    mailbox.addHandlerAsync(event, () => {
      if (!listening) return;
      listener();
      notifyOutlookItemChanged();
    });
    return () => {
      listening = false;
      try {
        mailbox.removeHandlerAsync(event);
      } catch {
        // The pane may be closing.
      }
    };
  } catch {
    return () => undefined;
  }
}

type ThreadCreating = NonNullable<ChatEvents['onThreadCreating']>;

function followedItemKey(chats: ItemChats): string | null {
  const key = currentOutlookItemKey();
  if (isReadItemKey(key)) return key === 'read:' ? null : key;
  const source = currentOutlookReplySourceKey();
  return source && chats.chatFor(source) ? source : null;
}

/** Gives each email its own chat once Office is ready. */
export function startPaneItemChats(
  navigation: PaneChatNavigation,
  chatExists: (threadId: string) => Promise<boolean>,
  userId: string,
): { stop: () => void; onThreadCreating: ThreadCreating } {
  let stop: (() => void) | undefined;
  let stopped = false;
  let onStart: ThreadCreating | undefined;
  void officeReady().then(
    () => {
      if (stopped) return;
      const chats = createItemChats(userId);
      stop = followOutlookItem({
        navigation,
        chats,
        currentItemKey: () => followedItemKey(chats),
        legacyItemKey: currentOutlookLegacyReadKey,
        canRememberChat: (itemKey) =>
          currentOutlookReplySourceKey() !== itemKey,
        watchItem: watchOutlookItem,
        watchNewChats(listener) {
          onStart = listener;
          return () => {
            onStart = undefined;
          };
        },
        chatExists,
        rememberChatItem,
      });
    },
    () => undefined,
  );
  return {
    stop() {
      if (stopped) return;
      stopped = true;
      stop?.();
    },
    onThreadCreating() {
      const itemKey = currentOutlookItemKey();
      const complete = onStart?.();
      return (threadId) => {
        if (stopped) return;
        if (threadId !== undefined) rememberChatItem(threadId, itemKey);
        complete?.(threadId);
      };
    },
  };
}
