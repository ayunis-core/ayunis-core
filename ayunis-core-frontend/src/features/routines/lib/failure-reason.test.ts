import { createInstance } from 'i18next';
import { describe, expect, it } from 'vitest';
import common from '@/shared/locales/de/common.json';
import routines from '@/shared/locales/de/routines.json';
import { failureReasonKey, failureReasonText } from './failure-reason';

describe('failureReasonKey', () => {
  it.each([
    ['finish_routine_not_called', 'failureReason.finishNotCalled'],
    ['timeout', 'failureReason.timeout'],
    ['ROUTINE_SUBSCRIPTION_REQUIRED', 'failureReason.subscriptionRequired'],
    ['CREDIT_BUDGET_EXCEEDED', 'failureReason.credits'],
    ['QUOTA_EXCEEDED', 'failureReason.credits'],
    ['TRIAL_CREDITS_EXHAUSTED', 'failureReason.trialCreditsExhausted'],
    ['NO_ACTIVE_SUBSCRIPTION', 'failureReason.noActiveSubscription'],
    ['UNAUTHORIZED_ACCESS', 'failureReason.model'],
    ['MODEL_MODE_UNAVAILABLE', 'failureReason.model'],
    ['interrupted', 'failureReason.interrupted'],
    ['ACADEMY_CERTIFICATE_REQUIRED', 'failureReason.academyCertificate'],
    ['permission_missing', 'failureReason.permissionMissing'],
  ])('explains %s', (reason, key) => {
    expect(failureReasonKey(reason)).toBe(key);
  });

  it('falls back to a generic explanation for an unknown code', () => {
    expect(failureReasonKey('PROVIDER_UNAVAILABLE_TIMEOUT_BEDROCK')).toBe(
      'failureReason.unknown',
    );
  });
});

describe('failureReasonText', () => {
  it('explains a run refused by fair use without a time, since none is stored', async () => {
    const i18n = createInstance();
    await i18n.init({ lng: 'de', resources: { de: { common, routines } } });

    expect(failureReasonText('FAIR_USE_LIMIT_REACHED', i18n)).toBe(
      'Sie haben Premium-Modelle zuletzt sehr intensiv genutzt.',
    );
  });
});
