import { aNotification } from 'src/domain/notifications/application/testing/notification.fixtures';
import { NotificationMediaType } from 'src/domain/notifications/domain/notification-media';
import { NotificationMapper } from './notification.mapper';

describe('NotificationMapper', () => {
  const mapper = new NotificationMapper();

  it('keeps every field through a record round trip', () => {
    const notification = aNotification({
      readAt: new Date('2026-11-07T09:00:00.000Z'),
    });

    expect(mapper.toDomain(mapper.toRecord(notification))).toEqual(
      notification,
    );
  });

  it.each([
    [
      'an image',
      {
        type: NotificationMediaType.IMAGE,
        storageKey: 'notifications/routinen-sind-da.png',
        contentType: 'image/png',
      },
    ],
    [
      'a Loom video',
      {
        type: NotificationMediaType.LOOM,
        url: 'https://www.loom.com/embed/4f7c2d9e1b8a4c6d9e2f1a3b5c7d9e0f',
      },
    ],
    [
      'a Vimeo video',
      {
        type: NotificationMediaType.VIMEO,
        url: 'https://player.vimeo.com/video/76979871',
      },
    ],
  ] as const)(
    'keeps a notification without subheadline and with %s',
    (_label, media) => {
      const notification = aNotification({
        subheadline: null,
        media,
        routineId: null,
        routineThreadId: null,
      });

      expect(mapper.toDomain(mapper.toRecord(notification))).toEqual(
        notification,
      );
    },
  );
});
