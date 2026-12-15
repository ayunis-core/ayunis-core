import type { MouseEvent } from 'react';
import type {
  NotificationResponseDto,
  ReleaseNoteResponseDto,
} from '@ayunis/api-client/schemas';
import {
  trackOpenPanelEvent,
  type NotificationEntryPoint,
  type ReleaseNoteEntryPoint,
} from '@/shared/lib/openpanel-events';

/**
 * The entry point of the next detail page to open, noted by the link that was
 * clicked. It lives only in memory and is taken by the next open of its kind,
 * so a reload, a deep link or browser history reports `direct`.
 */
function nextEntryPoint<EntryPoint extends string>() {
  let next: { id: string; entryPoint: EntryPoint } | null = null;
  return {
    note: (id: string, entryPoint: EntryPoint) => {
      next = { id, entryPoint };
    },
    take: (id: string): EntryPoint | 'direct' => {
      const noted = next;
      next = null;
      return noted?.id === id ? noted.entryPoint : 'direct';
    },
  };
}

const notificationEntry =
  nextEntryPoint<Exclude<NotificationEntryPoint, 'direct'>>();
const releaseNoteEntry =
  nextEntryPoint<Exclude<ReleaseNoteEntryPoint, 'direct'>>();

export const noteNotificationEntryPoint = notificationEntry.note;
export const noteReleaseNoteEntryPoint = releaseNoteEntry.note;

/**
 * A modified click opens the link elsewhere; noting it would leave an entry
 * point behind that a later open in this tab picks up.
 */
export function opensInThisTab(event: MouseEvent): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

/** For a notification page's first render, before opening it reads it. */
export function trackNotificationOpened(
  notification: Pick<NotificationResponseDto, 'id' | 'type' | 'readAt'>,
): void {
  trackOpenPanelEvent('notification_opened', {
    notification_type: notification.type,
    entry_point: notificationEntry.take(notification.id),
    was_unread: notification.readAt === null,
  });
}

/** For a release note page's first render, before opening it reads it. */
export function trackReleaseNoteOpened(
  releaseNote: Pick<ReleaseNoteResponseDto, 'id' | 'unread'>,
): void {
  trackOpenPanelEvent('release_note_opened', {
    entry_point: releaseNoteEntry.take(releaseNote.id),
    was_unread: releaseNote.unread,
    release_note_id: releaseNote.id,
  });
}
