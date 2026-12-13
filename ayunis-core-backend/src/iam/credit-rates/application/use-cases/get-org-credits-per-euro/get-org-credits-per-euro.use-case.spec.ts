import type { UUID } from 'crypto';
import type { OrgCreditRateRepository } from 'src/iam/credit-rates/application/ports/org-credit-rate.repository.port';
import {
  PlatformConfigInvalidValueError,
  PlatformConfigNotFoundError,
} from 'src/iam/platform-config/application/platform-config.errors';
import type { GetCreditsPerEuroUseCase } from 'src/iam/platform-config/application/use-cases/get-credits-per-euro/get-credits-per-euro.use-case';
import { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';
import { GetOrgCreditsPerEuroQuery } from './get-org-credits-per-euro.query';
import { GetOrgCreditsPerEuroUseCase } from './get-org-credits-per-euro.use-case';

const ORG_ID = '22222222-2222-4222-8222-222222222222' as UUID;

describe('GetOrgCreditsPerEuroUseCase', () => {
  let creditRateValue: number | null;
  let globalValue: jest.Mock<Promise<number>, []>;
  let useCase: GetOrgCreditsPerEuroUseCase;

  beforeEach(() => {
    creditRateValue = null;
    globalValue = jest.fn().mockResolvedValue(1000);
    useCase = new GetOrgCreditsPerEuroUseCase(
      {
        findCreditsPerEuroByOrgId: (orgId: UUID) =>
          Promise.resolve(orgId === ORG_ID ? creditRateValue : null),
      } as unknown as OrgCreditRateRepository,
      { execute: globalValue } as unknown as GetCreditsPerEuroUseCase,
    );
  });

  const execute = () => useCase.execute(new GetOrgCreditsPerEuroQuery(ORG_ID));

  it("uses the org's credit rate instead of the global value", async () => {
    creditRateValue = 800.5;

    expect(await execute()).toBe(800.5);
  });

  it('uses the global value for an org without a credit rate', async () => {
    expect(await execute()).toBe(1000);
  });

  it('gives no credits per euro when the org has no credit rate and no global value is set', async () => {
    globalValue.mockRejectedValue(
      new PlatformConfigNotFoundError(PlatformConfigKey.CREDITS_PER_EURO),
    );

    expect(await execute()).toBeNull();
  });

  it('still fails on a corrupt global value for an org without a credit rate', async () => {
    globalValue.mockRejectedValue(
      new PlatformConfigInvalidValueError(
        PlatformConfigKey.CREDITS_PER_EURO,
        'stored value is not a valid number',
      ),
    );

    await expect(execute()).rejects.toThrow(PlatformConfigInvalidValueError);
  });

  it('ignores a missing or corrupt global value for an org with a credit rate', async () => {
    creditRateValue = 1200;
    globalValue.mockRejectedValue(
      new PlatformConfigInvalidValueError(
        PlatformConfigKey.CREDITS_PER_EURO,
        'stored value is not a valid number',
      ),
    );

    expect(await execute()).toBe(1200);
  });
});
