import type { PlatformConfigRepositoryPort } from 'src/iam/platform-config/application/ports/platform-config.repository.port';
import { PlatformConfigInvalidValueError } from 'src/iam/platform-config/application/platform-config.errors';
import { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';
import { SetFairUseWindowsCommand } from './set-fair-use-windows.command';
import { SetFairUseWindowsUseCase } from './set-fair-use-windows.use-case';

const HOUR_MS = 60 * 60 * 1000;

describe('SetFairUseWindowsUseCase', () => {
  let repository: jest.Mocked<PlatformConfigRepositoryPort>;
  let useCase: SetFairUseWindowsUseCase;

  beforeEach(() => {
    repository = {
      get: jest.fn(),
      set: jest.fn(),
      setMany: jest.fn().mockResolvedValue(undefined),
    };
    useCase = new SetFairUseWindowsUseCase(repository);
  });

  it('stores both windows together', async () => {
    await useCase.execute(
      new SetFairUseWindowsCommand({
        windows: {
          short: { lengthMs: 3 * HOUR_MS, amountEur: 6.5 },
          long: { lengthMs: 168 * HOUR_MS, amountEur: 30 },
        },
      }),
    );

    expect(repository.setMany.mock.calls[0][0]).toEqual(
      new Map<PlatformConfigKey, string | null>([
        [PlatformConfigKey.COST_WINDOW_SHORT_LENGTH_MS, String(3 * HOUR_MS)],
        [PlatformConfigKey.COST_WINDOW_SHORT_AMOUNT_EUR, '6.5'],
        [PlatformConfigKey.COST_WINDOW_LONG_LENGTH_MS, String(168 * HOUR_MS)],
        [PlatformConfigKey.COST_WINDOW_LONG_AMOUNT_EUR, '30'],
      ]),
    );
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'keeps both stored windows when one value is %p',
    async (invalid) => {
      await expect(
        useCase.execute(
          new SetFairUseWindowsCommand({
            windows: {
              short: { lengthMs: 3 * HOUR_MS, amountEur: 6.5 },
              long: { lengthMs: 168 * HOUR_MS, amountEur: invalid },
            },
          }),
        ),
      ).rejects.toThrow(PlatformConfigInvalidValueError);
      expect(repository.setMany).not.toHaveBeenCalled();
    },
  );
});
