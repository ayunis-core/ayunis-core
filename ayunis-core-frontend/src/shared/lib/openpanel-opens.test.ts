import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  noteNotificationEntryPoint,
  noteReleaseNoteEntryPoint,
  trackNotificationOpened,
  trackReleaseNoteOpened,
} from './openpanel-opens';

const track = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('./openpanel', () => ({ openPanel: { track } }));

const notification = {
  id: 'notification-1',
  type: 'routine_error',
  readAt: null,
} as const;
const releaseNote = { id: 'release-note-1', unread: false };

function sentProperties() {
  return track.mock.calls.map(([, properties]) => properties as unknown);
}

afterEach(() => track.mockClear());

describe(trackNotificationOpened.name, () => {
  it('reports the entry point of the link that opened the notification, only for that open', () => {
    noteNotificationEntryPoint(notification.id, 'inbox');

    trackNotificationOpened(notification);
    trackNotificationOpened({ ...notification, readAt: '2026-12-15' });

    expect(track.mock.calls).toEqual([
      [
        'notification_opened',
        {
          notification_type: 'routine_error',
          entry_point: 'inbox',
          was_unread: true,
        },
      ],
      [
        'notification_opened',
        {
          notification_type: 'routine_error',
          entry_point: 'direct',
          was_unread: false,
        },
      ],
    ]);
  });

  it('reports a link to another notification as direct', () => {
    noteNotificationEntryPoint('notification-2', 'notification_island');

    trackNotificationOpened(notification);

    expect(sentProperties()).toEqual([
      expect.objectContaining({ entry_point: 'direct' }),
    ]);
  });
});

describe(trackReleaseNoteOpened.name, () => {
  it('reports the release note with the entry point of its link', () => {
    noteReleaseNoteEntryPoint(releaseNote.id, 'notification_island');

    trackReleaseNoteOpened(releaseNote);

    expect(track.mock.calls).toEqual([
      [
        'release_note_opened',
        {
          entry_point: 'notification_island',
          was_unread: false,
          release_note_id: 'release-note-1',
        },
      ],
    ]);
  });
});
