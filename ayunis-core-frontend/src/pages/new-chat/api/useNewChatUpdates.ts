import { useIsFeatureEnabled } from '@/features/feature-toggles';
import { useUnreadNotificationCount } from '@/features/notifications';
import { useUnreadReleaseNoteCount } from '@/features/release-notes';
import type { UnreadUpdates } from '@/pages/new-chat/model/unread-updates';

/** The unread counts the new chat shows under its composer. */
export function useNewChatUpdates(): UnreadUpdates {
  const { unreadByType } = useUnreadNotificationCount();
  const { unreadCount } = useUnreadReleaseNoteCount();
  const releaseNotesEnabled = useIsFeatureEnabled('releaseNotesEnabled');
  return {
    notifications: unreadByType,
    releaseNotes: releaseNotesEnabled ? unreadCount : undefined,
  };
}
