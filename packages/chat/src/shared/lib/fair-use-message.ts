import type { i18n as I18n, TFunction } from 'i18next';

export type FairUseWindow = 'short' | 'long';

/** A fair-use refusal as far as users may learn about it: never an amount or a limit. */
export interface FairUseLimit {
  /** ISO time from which premium models are available again. */
  availableAt?: string;
  /** The window that sets `availableAt`. */
  window?: FairUseWindow;
  /** The free model to continue with until `availableAt`. */
  modelName?: string;
}

/** The refusal in an API error's `metadata` or a run error event's `details`. */
export function fairUseLimitOf(details: unknown): FairUseLimit {
  if (typeof details !== 'object' || details === null) return {};
  const { availableAt, window, fallbackModelName } = details as Record<
    string,
    unknown
  >;
  return {
    availableAt: typeof availableAt === 'string' ? availableAt : undefined,
    window: window === 'short' || window === 'long' ? window : undefined,
    ...(typeof fallbackModelName === 'string' && {
      modelName: fallbackModelName,
    }),
  };
}

/** The message for a user refused by fair use, in `i18n`'s current language. */
export function fairUseMessage(
  i18n: I18n,
  limit: FairUseLimit,
  now = new Date(),
): string {
  const t = i18n.getFixedT(null, 'common');
  const sentences = [t(`fairUse.intensiveUse.${limit.window ?? 'recently'}`)];
  const availableAt = limit.availableAt ? new Date(limit.availableAt) : null;
  if (availableAt && !Number.isNaN(availableAt.getTime())) {
    const time = formatTime(t, i18n.language, availableAt, now);
    sentences.push(t('fairUse.availableAgain', { time }));
    if (limit.modelName) {
      sentences.push(t('fairUse.continueWith', { model: limit.modelName }));
    }
  }
  return sentences.join(' ');
}

function formatTime(
  t: TFunction,
  language: string,
  at: Date,
  now: Date,
): string {
  const time = new Intl.DateTimeFormat(language, {
    timeStyle: 'short',
  }).format(at);
  if (at.toDateString() === now.toDateString()) return time;
  const date = new Intl.DateTimeFormat(language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(at);
  return t('fairUse.dateAndTime', { date, time });
}
