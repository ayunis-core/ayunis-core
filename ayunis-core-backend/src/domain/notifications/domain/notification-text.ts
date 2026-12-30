import {
  NOTIFICATION_BODY_MAX_LENGTH,
  NOTIFICATION_HEADLINE_MAX_LENGTH,
  NOTIFICATION_SUBHEADLINE_MAX_LENGTH,
} from './notifications.constants';

export interface NotificationText {
  headline: string;
  subheadline: string | null;
  body: string;
}

export function trimNotificationText(text: NotificationText): NotificationText {
  return {
    headline: text.headline.trim(),
    subheadline: text.subheadline?.trim() ?? null,
    body: text.body.trim(),
  };
}

/**
 * Why a notification may not carry these texts, or null when it may; judges
 * them trimmed. A subheadline may be left out, but a given one must not be
 * blank.
 */
export function notificationTextViolation(
  text: NotificationText,
): string | null {
  const { headline, subheadline, body } = trimNotificationText(text);
  return (
    fieldViolation('headline', headline, NOTIFICATION_HEADLINE_MAX_LENGTH) ??
    (subheadline === null
      ? null
      : fieldViolation(
          'subheadline',
          subheadline,
          NOTIFICATION_SUBHEADLINE_MAX_LENGTH,
        )) ??
    fieldViolation('body', body, NOTIFICATION_BODY_MAX_LENGTH)
  );
}

function fieldViolation(
  field: string,
  text: string,
  maxLength: number,
): string | null {
  if (text.length === 0) return `${field} is empty`;
  if (text.length > maxLength) {
    return `${field} is longer than ${maxLength} characters`;
  }
  return null;
}
