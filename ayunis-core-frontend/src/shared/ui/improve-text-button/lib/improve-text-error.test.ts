import { AxiosError, type AxiosResponse } from 'axios';
import { createInstance } from 'i18next';
import { describe, expect, it } from 'vitest';
import de from '@/shared/locales/de/common.json';
import {
  improveTextErrorKey,
  improveTextErrorMessage,
} from './improve-text-error';

const ROUTINE_CODES = {
  emptyAnswer: 'ROUTINE_PROMPT_IMPROVEMENT_FAILED',
  anonymousOnly: 'ROUTINE_PROMPT_IMPROVEMENT_UNAVAILABLE',
};

function failure(code: string, metadata?: Record<string, unknown>): AxiosError {
  const response = { data: { code, metadata }, status: 422 } as AxiosResponse;
  return new AxiosError('failed', undefined, undefined, undefined, response);
}

describe('improveTextErrorKey', () => {
  it.each([
    ['ROUTINE_PROMPT_IMPROVEMENT_FAILED', 'improveText.emptyAnswer'],
    ['ROUTINE_PROMPT_IMPROVEMENT_UNAVAILABLE', 'improveText.anonymousOnly'],
    ['NO_DEFAULT_MODEL_FOUND', 'improveText.noModel'],
    ['TEAM_CREDIT_LIMIT_EXCEEDED', 'improveText.limitReached'],
    ['TRIAL_CREDITS_EXHAUSTED', 'improveText.trialCreditsExhausted'],
    ['NO_ACTIVE_SUBSCRIPTION', 'improveText.noActiveSubscription'],
  ])("explains the improver's own failure %s", (code, key) => {
    expect(improveTextErrorKey(failure(code), ROUTINE_CODES)).toBe(key);
  });

  it("does not read another improver's codes as this one's", () => {
    expect(
      improveTextErrorKey(
        failure('SKILL_TEXT_IMPROVEMENT_UNAVAILABLE'),
        ROUTINE_CODES,
      ),
    ).toBe('improveText.error');
  });

  it('falls back to the generic message when the request never got an answer', () => {
    expect(improveTextErrorKey(new Error('offline'), ROUTINE_CODES)).toBe(
      'improveText.error',
    );
  });
});

describe('improveTextErrorMessage', () => {
  it('tells a user refused by fair use when premium models are available again', async () => {
    const i18n = createInstance();
    await i18n.init({ lng: 'de', resources: { de: { common: de } } });
    const message = improveTextErrorMessage(
      failure('FAIR_USE_LIMIT_REACHED', {
        availableAt: '2026-12-19T13:30:00.000Z',
        window: 'long',
      }),
      ROUTINE_CODES,
      i18n,
    );

    expect(message).toContain('in den letzten Tagen');
    expect(message).toContain('wieder verfügbar');
  });
});
