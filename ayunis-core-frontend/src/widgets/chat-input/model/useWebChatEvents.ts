import { useNavigate } from '@tanstack/react-router';
import type { NotificationType } from '@ayunis/api-client/schemas';
import type { ChatNavigationTarget } from '@ayunis/chat/ui';

/** A place the chat or the new chat's pieces link to. */
export type WebChatTarget =
  | ChatNavigationTarget
  | { readonly kind: 'academy' }
  | { readonly kind: 'releaseNote'; readonly releaseNoteId: string }
  | { readonly kind: 'notification'; readonly notificationId: string }
  /** The inbox, filtered to one notification type. */
  | { readonly kind: 'inbox'; readonly type: NotificationType }
  | { readonly kind: 'releaseNotes' };

/** How Web opens a place the chat links to, and its address. */
export interface WebChatLinks {
  readonly onNavigate: (target: WebChatTarget) => void;
  readonly hrefFor: (target: WebChatTarget) => string;
}

/** The Web address of a place the chat links to. */
export function webChatHref(target: WebChatTarget): string {
  switch (target.kind) {
    case 'academy':
      return '/academy';
    case 'releaseNote':
      return `/news/${encodeURIComponent(target.releaseNoteId)}`;
    case 'notification':
      return `/inbox/${encodeURIComponent(target.notificationId)}`;
    case 'recording':
      return `/recordings/${encodeURIComponent(target.recordingId)}`;
    case 'inbox':
      return `/inbox?type=${encodeURIComponent(target.type)}`;
    case 'releaseNotes':
      return '/news';
  }
}

/** Opens the places the chat links to. */
export function useWebChatEvents(): WebChatLinks {
  const navigate = useNavigate();
  return {
    onNavigate: (target) => void navigate({ href: webChatHref(target) }),
    hrefFor: webChatHref,
  };
}
