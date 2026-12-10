import type { ReactNode } from 'react';
import { CalendarClock } from 'lucide-react';
import { Badge } from '@ayunis/ui/components/badge';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@ayunis/ui/components/item';
export interface ChatHistoryEntryData {
  readonly id: string;
  readonly title?: string | null;
  readonly createdAt: string;
  readonly isAnonymous: boolean;
  readonly origin: { readonly kind: string };
}

export function ChatHistoryEntry({
  chat,
  untitledLabel,
  anonymousLabel,
  actions,
  testId,
  renderTitle,
}: Readonly<{
  chat: ChatHistoryEntryData;
  untitledLabel: string;
  anonymousLabel: string;
  actions: ReactNode;
  testId?: string;
  renderTitle: (title: string, className: string) => ReactNode;
}>) {
  const createdDate = new Date(chat.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    // The link stretches over the whole row so the actions can sit above it
    // instead of being nested inside an anchor.
    <Item
      variant="outline"
      className="relative has-[a:hover]:bg-accent/50"
      data-testid={testId}
    >
      <ItemContent>
        <ItemTitle>
          {chat.origin.kind === 'routine' ? (
            <CalendarClock
              className="size-4 text-muted-foreground"
              data-testid="chat-routine-icon"
            />
          ) : null}
          {renderTitle(
            chat.title || untitledLabel,
            'outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50',
          )}
          {chat.isAnonymous ? (
            <Badge variant="outline" className="ml-2 text-xs">
              {anonymousLabel}
            </Badge>
          ) : null}
        </ItemTitle>
        <ItemDescription>{createdDate}</ItemDescription>
      </ItemContent>
      <ItemActions className="relative z-10">{actions}</ItemActions>
    </Item>
  );
}
