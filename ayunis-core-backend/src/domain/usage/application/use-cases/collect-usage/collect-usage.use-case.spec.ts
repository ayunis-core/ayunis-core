import type { UUID } from 'crypto';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import { CollectUsageUseCase } from './collect-usage.use-case';
import { CollectUsageCommand } from './collect-usage.command';
import {
  InvalidUsageDataError,
  UsageCollectionFailedError,
  UnexpectedUsageError,
} from 'src/domain/usage/application/usage.errors';
import { UsageCollectedEvent } from 'src/domain/usage/application/events/usage-collected.event';
import {
  createMockUsageRepository,
  TEST_API_KEY_ID,
  TEST_ORGANIZATION_ID,
  TEST_USER_ID,
} from 'src/domain/usage/application/testing/usage.fixtures';
import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { Usage } from 'src/domain/usage/domain/usage.entity';
import { AudioConsumption } from 'src/domain/usage/domain/consumptions/audio-consumption';
import {
  TokenConsumption,
  TokenRate,
} from 'src/domain/usage/domain/consumptions/token-consumption';
import {
  ApiKeyAttribution,
  Attribution,
  OrganizationAttribution,
  UserAttribution,
} from 'src/domain/usage/domain/value-objects/attribution';
import { Charge } from 'src/domain/usage/domain/value-objects/charge';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { GetOrgCreditsPerEuroUseCase } from 'src/iam/credit-rates/application/use-cases/get-org-credits-per-euro/get-org-credits-per-euro.use-case';
import type { GetOrgCreditsPerEuroQuery } from 'src/iam/credit-rates/application/use-cases/get-org-credits-per-euro/get-org-credits-per-euro.query';

const requestId = '66666666-6666-6666-6666-666666666666' as UUID;
const gpt = new ProviderModel(ModelProvider.OPENAI, 'gpt-4o');

function tokens(
  inputTokens: number,
  outputTokens: number,
  rate: TokenRate | null = new TokenRate(2, 8),
): TokenConsumption {
  return new TokenConsumption({
    providerModel: gpt,
    inputTokens,
    outputTokens,
    rate,
  });
}

function command(
  overrides: Partial<ConstructorParameters<typeof CollectUsageCommand>[0]> = {},
): CollectUsageCommand {
  return new CollectUsageCommand({
    organizationId: TEST_ORGANIZATION_ID,
    attribution: Attribution.user(TEST_USER_ID),
    category: UsageCategory.CHAT,
    consumption: tokens(1_000_000, 500_000),
    requestId,
    ...overrides,
  });
}

describe('CollectUsageUseCase', () => {
  let usageRepository: ReturnType<typeof createMockUsageRepository>;
  let creditsPerEuroByOrg: Record<string, number | null>;
  let eventEmitter: { emitAsync: jest.Mock };
  let useCase: CollectUsageUseCase;

  function savedUsage(): Usage {
    const usage = usageRepository.save.mock.calls[0]?.[0];
    if (!usage) throw new Error('save was not called');
    return usage;
  }

  beforeEach(() => {
    usageRepository = createMockUsageRepository();
    creditsPerEuroByOrg = { [TEST_ORGANIZATION_ID]: 100 };
    const getOrgCreditsPerEuro = {
      execute: ({ orgId }: GetOrgCreditsPerEuroQuery) =>
        Promise.resolve(
          orgId in creditsPerEuroByOrg ? creditsPerEuroByOrg[orgId] : 1,
        ),
    };
    eventEmitter = { emitAsync: jest.fn().mockResolvedValue([]) };
    useCase = new CollectUsageUseCase(
      usageRepository,
      getOrgCreditsPerEuro as unknown as GetOrgCreditsPerEuroUseCase,
      eventEmitter as unknown as EventEmitter2,
    );
  });

  describe('charge', () => {
    it("charges the consumption cost in EUR and cost × the organization's credits per euro", async () => {
      await useCase.execute(command());

      // 1M input × 2 EUR + 0.5M output × 8 EUR = 6 EUR = 600 credits
      expect(savedUsage().charge?.eur).toBeCloseTo(6, 6);
      expect(savedUsage().charge?.credits).toBeCloseTo(600, 6);
    });

    it('stores no charge for an unpriced consumption', async () => {
      await useCase.execute(command({ consumption: tokens(100, 50, null) }));

      expect(savedUsage().charge).toBeNull();
    });

    it('keeps the EUR cost without credits when credits per euro is not configured', async () => {
      creditsPerEuroByOrg[TEST_ORGANIZATION_ID] = null;

      await useCase.execute(command());

      expect(savedUsage().charge).toEqual(new Charge(6, null));
    });

    it('charges a non-token consumption at its own rate', async () => {
      await useCase.execute(
        command({
          category: UsageCategory.RECORDINGS,
          consumption: new AudioConsumption({
            providerModel: new ProviderModel(
              ModelProvider.MISTRAL,
              'voxtral-mini-latest',
            ),
            seconds: 90,
            eurPerMinute: 0.004,
          }),
        }),
      );

      expect(savedUsage().charge?.credits).toBeCloseTo(0.6, 6);
      expect(savedUsage().category).toBe(UsageCategory.RECORDINGS);
    });
  });

  describe('attribution', () => {
    it('stores the attribution the caller passed', async () => {
      await useCase.execute(
        command({
          attribution: Attribution.apiKey(TEST_API_KEY_ID),
          category: UsageCategory.API,
        }),
      );

      expect(savedUsage().attribution).toEqual(
        new ApiKeyAttribution(TEST_API_KEY_ID),
      );
      expect(savedUsage().organizationId).toBe(TEST_ORGANIZATION_ID);
    });

    it('accepts organization attribution only when it is passed explicitly', async () => {
      await useCase.execute(
        command({ attribution: Attribution.organization() }),
      );

      expect(savedUsage().attribution).toBeInstanceOf(OrganizationAttribution);
    });

    it('fails a user entry without a user instead of attributing it to the organization', async () => {
      await expect(
        useCase.execute(command({ attribution: new UserAttribution(null) })),
      ).rejects.toThrow(UsageCollectionFailedError);
      expect(usageRepository.save).not.toHaveBeenCalled();
    });

    it('fails an API key entry without an API key', async () => {
      await expect(
        useCase.execute(command({ attribution: new ApiKeyAttribution(null) })),
      ).rejects.toThrow(UsageCollectionFailedError);
      expect(usageRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('validation', () => {
    it.each([
      ['input', tokens(-1, 50)],
      ['output', tokens(100, -1)],
    ])('rejects negative %s tokens', async (_name, consumption) => {
      await expect(useCase.execute(command({ consumption }))).rejects.toThrow(
        InvalidUsageDataError,
      );
      expect(usageRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('persistence and events', () => {
    it('wraps repository errors in UnexpectedUsageError', async () => {
      usageRepository.save.mockRejectedValue(new Error('Database error'));

      await expect(useCase.execute(command())).rejects.toThrow(
        UnexpectedUsageError,
      );
    });

    it('emits UsageCollectedEvent with the run mode after a successful save', async () => {
      const usage = await useCase.execute(command({ mode: ModelMode.MAX }));

      expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
        UsageCollectedEvent.EVENT_NAME,
        new UsageCollectedEvent(usage, ModelMode.MAX),
      );
      expect(savedUsage()).toBe(usage);
    });

    it('does not emit UsageCollectedEvent when save fails', async () => {
      usageRepository.save.mockRejectedValue(new Error('Database error'));

      await expect(useCase.execute(command())).rejects.toThrow();
      expect(eventEmitter.emitAsync).not.toHaveBeenCalled();
    });

    it('does not fail collection when a listener rejects', async () => {
      eventEmitter.emitAsync.mockRejectedValue(new Error('Listener failed'));

      await expect(useCase.execute(command())).resolves.toBeDefined();
    });
  });
});
