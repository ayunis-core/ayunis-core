import { useNavigate } from '@tanstack/react-router';
import type { ChatNavigationTarget } from '@ayunis/chat/surface';

/** The Web address of a place the chat links to. */
export function webChatHref(target: ChatNavigationTarget): string {
  switch (target.kind) {
    case 'academy':
      return '/academy';
    case 'releaseNote':
      return `/news/${encodeURIComponent(target.releaseNoteId)}`;
    case 'notification':
      return `/inbox/${encodeURIComponent(target.notificationId)}`;
    case 'recording':
      return `/recordings/${encodeURIComponent(target.recordingId)}`;
    case 'thread':
      return `/chats/${encodeURIComponent(target.threadId)}`;
    case 'inbox':
      return `/inbox?type=${encodeURIComponent(target.type)}`;
    case 'releaseNotes':
      return '/news';
    case 'path':
      return target.path;
  }
}

/** Opens the places the chat links to. */
export function useWebChatEvents(): {
  onNavigate: (target: ChatNavigationTarget) => void;
  hrefFor: (target: ChatNavigationTarget) => string;
} {
  const navigate = useNavigate();
  return {
    onNavigate: (target) => void navigate({ href: webChatHref(target) }),
    hrefFor: webChatHref,
  };
}
