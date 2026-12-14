import type { PlatformConfigRepositoryPort } from 'src/iam/platform-config/application/ports/platform-config.repository.port';
import { PlatformConfigInvalidValueError } from 'src/iam/platform-config/application/platform-config.errors';
import { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';
import { PlatformConfig } from 'src/iam/platform-config/domain/platform-config.entity';
import { GetConsumptionPricesUseCase } from './get-consumption-prices.use-case';

describe('GetConsumptionPricesUseCase', () => {
  let stored: Map<PlatformConfigKey, string>;
  let useCase: GetConsumptionPricesUseCase;

  beforeEach(() => {
    stored = new Map();
    const repository: jest.Mocked<PlatformConfigRepositoryPort> = {
      get: jest.fn((key: PlatformConfigKey) => {
        const value = stored.get(key);
        return Promise.resolve(
          value === undefined ? null : new PlatformConfig({ key, value }),
        );
      }),
      set: jest.fn(),
      setMany: jest.fn(),
    };
    useCase = new GetConsumptionPricesUseCase(repository);
  });

  it('reads an unset price as no price and 0 as a free price', async () => {
    stored.set(PlatformConfigKey.OCR_EUR_PER_PAGE, '0');

    await expect(useCase.execute()).resolves.toEqual({
      transcriptionEurPerMinute: null,
      ocrEurPerPage: 0,
    });
  });

  it.each(['', 'abc', '-0.01', '1abc'])(
    'refuses to read a stored price %p rather than charging a wrong amount',
    async (value) => {
      stored.set(PlatformConfigKey.OCR_EUR_PER_PAGE, value);

      await expect(useCase.execute()).rejects.toThrow(
        PlatformConfigInvalidValueError,
      );
    },
  );
});
