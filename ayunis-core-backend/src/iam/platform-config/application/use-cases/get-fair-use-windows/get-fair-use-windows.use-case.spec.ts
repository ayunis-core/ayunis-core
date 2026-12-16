import type { PlatformConfigRepositoryPort } from 'src/iam/platform-config/application/ports/platform-config.repository.port';
import { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';
import { PlatformConfig } from 'src/iam/platform-config/domain/platform-config.entity';
import { GetFairUseWindowsUseCase } from './get-fair-use-windows.use-case';

const HOUR_MS = 60 * 60 * 1000;

describe('GetFairUseWindowsUseCase', () => {
  let stored: Map<PlatformConfigKey, string>;
  let useCase: GetFairUseWindowsUseCase;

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
    useCase = new GetFairUseWindowsUseCase(repository);
  });

  it('enforces 5 h / €8 and 7 d / €25 while nothing is set', async () => {
    await expect(useCase.execute()).resolves.toEqual({
      short: { lengthMs: 5 * HOUR_MS, amountEur: 8 },
      long: { lengthMs: 7 * 24 * HOUR_MS, amountEur: 25 },
    });
  });

  it.each(['', ' ', '0', '-1', 'abc', '1abc', 'Infinity'])(
    'falls back to the default for a stored value %p instead of disabling the window',
    async (value) => {
      stored.set(PlatformConfigKey.COST_WINDOW_LONG_AMOUNT_EUR, value);
      stored.set(PlatformConfigKey.COST_WINDOW_SHORT_AMOUNT_EUR, '12.5');

      const windows = await useCase.execute();

      expect(windows.long.amountEur).toBe(25);
      expect(windows.short.amountEur).toBe(12.5);
    },
  );

  it('returns a changed window on the next call', async () => {
    stored.set(PlatformConfigKey.COST_WINDOW_SHORT_LENGTH_MS, String(HOUR_MS));
    await useCase.execute();

    stored.set(
      PlatformConfigKey.COST_WINDOW_SHORT_LENGTH_MS,
      String(2 * HOUR_MS),
    );

    await expect(useCase.execute()).resolves.toMatchObject({
      short: { lengthMs: 2 * HOUR_MS },
    });
  });
});
