import { createInstance, type i18n as I18n } from 'i18next';
import { beforeEach, describe, expect, it } from 'vitest';
import de from '#/locales/de/common.json';
import en from '#/locales/en/common.json';
import { fairUseLimitOf, fairUseMessage } from './fair-use-message';

const NOW = new Date(2026, 11, 16, 9, 15);

describe('fairUseMessage', () => {
  let i18n: I18n;

  beforeEach(async () => {
    i18n = createInstance();
    await i18n.init({
      lng: 'de',
      resources: { de: { common: de }, en: { common: en } },
    });
  });

  it('names only the time when premium models are available again later today', () => {
    const availableAt = new Date(2026, 11, 16, 14, 30).toISOString();

    expect(fairUseMessage(i18n, { availableAt, window: 'short' }, NOW)).toBe(
      'Sie haben Premium-Modelle in den letzten Stunden sehr intensiv genutzt. Ab 14:30 wieder verfügbar.',
    );
  });

  it('names weekday and date when premium models are available again on another day', () => {
    const availableAt = new Date(2026, 11, 18, 8, 5).toISOString();

    expect(fairUseMessage(i18n, { availableAt, window: 'long' }, NOW)).toBe(
      'Sie haben Premium-Modelle in den letzten Tagen sehr intensiv genutzt. Ab Freitag, 18. Dezember um 08:05 wieder verfügbar.',
    );
  });

  it('names the free model to continue with until then', () => {
    const availableAt = new Date(2026, 11, 16, 14, 30).toISOString();

    expect(
      fairUseMessage(
        i18n,
        { availableAt, window: 'short', modelName: 'Mistral Small' },
        NOW,
      ),
    ).toBe(
      'Sie haben Premium-Modelle in den letzten Stunden sehr intensiv genutzt. Ab 14:30 wieder verfügbar. Bis dahin können Sie mit Mistral Small weiterarbeiten.',
    );
  });

  it('explains a refusal without a time, as stored for a failed routine', () => {
    expect(fairUseMessage(i18n, {}, NOW)).toBe(
      'Sie haben Premium-Modelle zuletzt sehr intensiv genutzt.',
    );
  });

  it('speaks the user’s language', async () => {
    await i18n.changeLanguage('en');
    const availableAt = new Date(2026, 11, 16, 14, 30).toISOString();

    expect(fairUseMessage(i18n, { availableAt, window: 'short' }, NOW)).toBe(
      'You have used premium models very intensively in the last few hours. Available again from 2:30 PM.',
    );
  });
});

describe('fairUseLimitOf', () => {
  it('reads the release time and window and ignores anything else', () => {
    expect(
      fairUseLimitOf({
        availableAt: '2026-12-16T13:30:00.000Z',
        window: 'long',
        modelTurn: 3,
      }),
    ).toEqual({ availableAt: '2026-12-16T13:30:00.000Z', window: 'long' });
  });

  it('names the free model a refusal offers to continue with', () => {
    expect(
      fairUseLimitOf({
        availableAt: '2026-12-16T13:30:00.000Z',
        window: 'short',
        fallbackModelName: 'Mistral Small',
      }),
    ).toEqual({
      availableAt: '2026-12-16T13:30:00.000Z',
      window: 'short',
      modelName: 'Mistral Small',
    });
  });
});
