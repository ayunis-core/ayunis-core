import { useWebChatEvents } from '@/widgets/chat-input';
import {
  noteNotificationEntryPoint,
  noteReleaseNoteEntryPoint,
} from '@/shared/lib/openpanel-opens';

/**
 * On the new chat, links to a single notification or release note come only
 * from the notification island under the composer.
 */
export function useNewChatLinks(): ReturnType<typeof useWebChatEvents> {
  const links = useWebChatEvents();
  return {
    ...links,
    onNavigate: (target) => {
      if (target.kind === 'notification') {
        noteNotificationEntryPoint(
          target.notificationId,
          'notification_island',
        );
      } else if (target.kind === 'releaseNote') {
        noteReleaseNoteEntryPoint(target.releaseNoteId, 'notification_island');
      }
      links.onNavigate(target);
    },
  };
}
