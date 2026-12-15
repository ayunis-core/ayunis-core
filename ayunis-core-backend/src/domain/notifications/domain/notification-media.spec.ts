import {
  NotificationMediaType,
  notificationMediaViolation,
} from './notification-media';
import { NOTIFICATION_MEDIA_URL_MAX_LENGTH } from './notifications.constants';

describe('notificationMediaViolation', () => {
  it.each([
    [
      NotificationMediaType.LOOM,
      'https://www.loom.com/embed/4f7c2d9e1b8a4c6d9e2f1a3b5c7d9e0f?hide_owner=true',
    ],
    [NotificationMediaType.VIMEO, 'https://player.vimeo.com/video/76979871'],
    [
      NotificationMediaType.SUPERCUT,
      'https://supercut.ai/embed/ayunis/lmJBuUlOgCzHsrBDOWGZz5',
    ],
  ] as const)('accepts a %s video under its embed prefix', (type, url) => {
    expect(notificationMediaViolation({ type, url })).toBeNull();
  });

  it('rejects a Vimeo URL as a Loom video', () => {
    expect(
      notificationMediaViolation({
        type: NotificationMediaType.LOOM,
        url: 'https://player.vimeo.com/video/76979871',
      }),
    ).not.toBeNull();
  });

  it.each([
    ['a Loom share link', 'https://www.loom.com/share/4f7c2d9e1b8a'],
    // eslint-disable-next-line sonarjs/no-clear-text-protocols -- the insecure URL is the rejected input
    ['plain http', 'http://www.loom.com/embed/4f7c2d9e1b8a'],
    ['a look-alike host', 'https://www.loom.com.example.org/embed/4f7c'],
    ['another video host', 'https://www.youtube.com/embed/dQw4w9WgXcQ'],
    [
      'an over-long URL',
      `https://www.loom.com/embed/${'a'.repeat(NOTIFICATION_MEDIA_URL_MAX_LENGTH)}`,
    ],
  ])('rejects %s as a Loom video', (_label, url) => {
    expect(
      notificationMediaViolation({ type: NotificationMediaType.LOOM, url }),
    ).not.toBeNull();
  });

  it('accepts a stored image', () => {
    expect(
      notificationMediaViolation({
        type: NotificationMediaType.IMAGE,
        storageKey: 'notifications/routinen-sind-da.png',
        contentType: 'image/png',
      }),
    ).toBeNull();
  });

  it.each([
    [
      'an SVG',
      { storageKey: 'notifications/a.svg', contentType: 'image/svg+xml' },
    ],
    ['an empty storage key', { storageKey: ' ', contentType: 'image/png' }],
  ])('rejects %s as an image', (_label, image) => {
    expect(
      notificationMediaViolation({
        type: NotificationMediaType.IMAGE,
        ...image,
      }),
    ).not.toBeNull();
  });
});
