import type { PlatformConfigRepositoryPort } from 'src/iam/platform-config/application/ports/platform-config.repository.port';
import { PlatformConfigInvalidValueError } from 'src/iam/platform-config/application/platform-config.errors';
import { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';
import { SetConsumptionPricesCommand } from './set-consumption-prices.command';
import { SetConsumptionPricesUseCase } from './set-consumption-prices.use-case';

describe('SetConsumptionPricesUseCase', () => {
  let repository: jest.Mocked<PlatformConfigRepositoryPort>;
  let useCase: SetConsumptionPricesUseCase;

  beforeEach(() => {
    repository = {
      get: jest.fn(),
      set: jest.fn(),
      setMany: jest.fn().mockResolvedValue(undefined),
    };
    useCase = new SetConsumptionPricesUseCase(repository);
  });

  it('stores 0 as a free price and removes a cleared price', async () => {
    await useCase.execute(
      new SetConsumptionPricesCommand({
        prices: {
          transcriptionEurPerMinute: null,
          ocrEurPerPage: 0,
        },
      }),
    );

    expect(repository.setMany.mock.calls[0][0]).toEqual(
      new Map<PlatformConfigKey, string | null>([
        [PlatformConfigKey.TRANSCRIPTION_EUR_PER_MINUTE, null],
        [PlatformConfigKey.OCR_EUR_PER_PAGE, '0'],
      ]),
    );
  });

  it.each([-0.01, Number.NaN, Number.POSITIVE_INFINITY])(
    'keeps every stored price when one new price is %p',
    async (invalid) => {
      await expect(
        useCase.execute(
          new SetConsumptionPricesCommand({
            prices: {
              transcriptionEurPerMinute: 0.006,
              ocrEurPerPage: invalid,
            },
          }),
        ),
      ).rejects.toThrow(PlatformConfigInvalidValueError);
      expect(repository.setMany).not.toHaveBeenCalled();
    },
  );
});
