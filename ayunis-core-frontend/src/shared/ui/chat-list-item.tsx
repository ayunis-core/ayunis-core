import type { ComponentProps } from 'react';
import { Link } from '@tanstack/react-router';
import { ChatHistoryEntry } from '@/shared/ui/chat-history-entry';

type ChatListItemProps = Omit<
  ComponentProps<typeof ChatHistoryEntry>,
  'renderTitle'
>;

export function ChatListItem(props: Readonly<ChatListItemProps>) {
  return (
    <ChatHistoryEntry
      {...props}
      renderTitle={(title, className) => (
        <Link
          to="/chats/$threadId"
          params={{ threadId: props.chat.id }}
          className={className}
        >
          {title}
        </Link>
      )}
    />
  );
}
