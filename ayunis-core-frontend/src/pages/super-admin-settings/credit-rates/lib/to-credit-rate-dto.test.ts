import { describe, expect, it } from 'vitest';
import type { CreditRateResponseDto } from '@ayunis/api-client';
import { toUpdateCreditRateDto } from './to-credit-rate-dto';
import { toCreditRateFormFields } from './to-credit-rate-form-fields';

describe('toUpdateCreditRateDto', () => {
  const creditRate: CreditRateResponseDto = {
    id: '3f1c8f8e-8a54-4c3e-9a51-0d4f1b2c6e7a',
    name: 'Kommunalrabatt',
    creditsPerEuro: 812.5,
    isDefault: true,
  };

  it('leaves out an unchanged default mark, so a stale dialog cannot move the default back', () => {
    const fields = toCreditRateFormFields(creditRate);

    expect(
      toUpdateCreditRateDto({ ...fields, name: 'Rabatt' }, creditRate),
    ).toEqual({ name: 'Rabatt', creditsPerEuro: 812.5 });
  });

  it.each([true, false])(
    'sends the default mark when the box was changed to %s',
    (isDefault) => {
      const loaded = { ...creditRate, isDefault: !isDefault };
      const fields = toCreditRateFormFields(loaded);

      expect(
        toUpdateCreditRateDto({ ...fields, isDefault }, loaded).isDefault,
      ).toBe(isDefault);
    },
  );
});
