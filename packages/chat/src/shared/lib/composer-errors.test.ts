import { createInstance } from 'i18next';
import { describe, expect, it } from 'vitest';
import de from '#/locales/de/common.json';
import { fairUseRefusalMessage } from './composer-errors';

function apiError(code: string, metadata?: Record<string, unknown>) {
  return {
    isAxiosError: true,
    response: { status: 429, data: { code, metadata } },
  };
}

describe('fairUseRefusalMessage', () => {
  it('tells a user whose upload fair use refused when uploads are available again', async () => {
    const i18n = createInstance();
    await i18n.init({ lng: 'de', resources: { de: { common: de } } });

    const message = fairUseRefusalMessage(
      apiError('FAIR_USE_LIMIT_REACHED', {
        availableAt: '2026-12-16T13:30:00.000Z',
        window: 'short',
      }),
      i18n,
    );

    expect(message).toContain('in den letzten Stunden');
    expect(message).toContain('wieder verfügbar');
  });

  it('leaves every other upload error to the upload messages', async () => {
    const i18n = createInstance();
    await i18n.init({ lng: 'de', resources: { de: { common: de } } });

    expect(
      fairUseRefusalMessage(apiError('CREDIT_BUDGET_EXCEEDED'), i18n),
    ).toBeUndefined();
  });
});
