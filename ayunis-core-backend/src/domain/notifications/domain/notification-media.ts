import { isAllowedImageContentType } from 'src/common/util/content-type.util';
import { NOTIFICATION_MEDIA_URL_MAX_LENGTH } from './notifications.constants';

export enum NotificationMediaType {
  IMAGE = 'image',
  LOOM = 'loom',
  VIMEO = 'vimeo',
  SUPERCUT = 'supercut',
}

export type NotificationVideoType = Exclude<
  NotificationMediaType,
  NotificationMediaType.IMAGE
>;

/** The notification detail embeds each kind of video only from here. */
export const VIDEO_EMBED_URL_PREFIXES: Record<NotificationVideoType, string> = {
  [NotificationMediaType.LOOM]: 'https://www.loom.com/embed/',
  [NotificationMediaType.VIMEO]: 'https://player.vimeo.com/video/',
  [NotificationMediaType.SUPERCUT]: 'https://supercut.ai/embed/',
};

/** An image stored in the storage module, served only to the recipient. */
export interface NotificationImage {
  readonly type: NotificationMediaType.IMAGE;
  readonly storageKey: string;
  readonly contentType: string;
}

/** A video, embedded by its URL under the embed prefix of its type. */
export interface NotificationVideo {
  readonly type: NotificationVideoType;
  readonly url: string;
}

export type NotificationMedia = NotificationImage | NotificationVideo;

export function isNotificationVideo(
  media: NotificationMedia,
): media is NotificationVideo {
  return media.type !== NotificationMediaType.IMAGE;
}

/** The video an embed URL plays, or null when no supported host embeds it. */
export function videoFromEmbedUrl(url: string): NotificationVideo | null {
  const types = Object.keys(
    VIDEO_EMBED_URL_PREFIXES,
  ) as NotificationVideoType[];
  const type = types.find((videoType) =>
    url.startsWith(VIDEO_EMBED_URL_PREFIXES[videoType]),
  );
  return type ? { type, url } : null;
}

/**
 * Why a notification may not carry this media, or null when it may. The
 * release-note sync applies the same rules to a release note's media.
 */
export function notificationMediaViolation(
  media: NotificationMedia,
): string | null {
  if (isNotificationVideo(media)) {
    const prefix = VIDEO_EMBED_URL_PREFIXES[media.type];
    if (!media.url.startsWith(prefix)) {
      return `a ${media.type} video needs a URL starting with ${prefix}`;
    }
    if (media.url.length > NOTIFICATION_MEDIA_URL_MAX_LENGTH) {
      return `the video URL is longer than ${NOTIFICATION_MEDIA_URL_MAX_LENGTH} characters`;
    }
    return null;
  }
  if (media.storageKey.trim().length === 0) {
    return 'an image needs a storage key';
  }
  if (!isAllowedImageContentType(media.contentType)) {
    return `images of type ${media.contentType} are not supported`;
  }
  return null;
}
