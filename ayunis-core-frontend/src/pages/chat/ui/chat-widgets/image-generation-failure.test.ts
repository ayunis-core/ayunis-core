import { createInstance, type i18n as I18n } from 'i18next';
import { beforeAll, describe, expect, it } from 'vitest';
import chat from '@/shared/locales/de/chat.json';
import common from '@/shared/locales/de/common.json';
import { imageGenerationFailureReason } from './image-generation-failure';

describe('imageGenerationFailureReason', () => {
  let i18n: I18n;

  beforeAll(async () => {
    i18n = createInstance();
    await i18n.init({ lng: 'de', resources: { de: { chat, common } } });
  });

  it('explains an image refused by fair use with the fair-use message, without a time since none is stored', () => {
    expect(imageGenerationFailureReason('FAIR_USE_LIMIT_REACHED', i18n)).toBe(
      'Sie haben Premium-Modelle zuletzt sehr intensiv genutzt.',
    );
  });

  it('keeps explaining a stored refusal of the former image limit', () => {
    expect(imageGenerationFailureReason('QUOTA_EXCEEDED', i18n)).toBe(
      'Sie haben das Limit für Bildgenerierungen erreicht. Bitte versuchen Sie es später erneut.',
    );
  });

  it('names no reason for a code the user cannot act on', () => {
    expect(
      imageGenerationFailureReason('PROVIDER_UNAVAILABLE_TIMEOUT_AZURE', i18n),
    ).toBeUndefined();
  });
});
