import {
  aUserContext,
  createMockContextService,
  TEST_USER_ID,
} from 'src/common/context/testing/context.fixtures';
import { ConnectorNotSetUpError } from 'src/domain/connectors/application/connectors.errors';
import { ConnectorProduct } from 'src/domain/connectors/domain/connector-product.enum';
import { KnowledgeBaseNotFoundError } from 'src/domain/knowledge-bases/application/knowledge-bases.errors';
import {
  KnowledgeBaseSyncDisabledError,
  SyncedLocationAlreadyExistsError,
} from 'src/domain/knowledge-base-sync/application/knowledge-base-sync.errors';
import {
  CONNECTOR_ID,
  enabledProviders,
  InMemorySyncedLocationsRepository,
  KNOWLEDGE_BASE_ID,
  ORG_ID,
} from 'src/domain/knowledge-base-sync/application/testing/knowledge-base-sync.fixtures';
import type { SyncRunRequest } from 'src/domain/knowledge-base-sync/application/ports/sync-runs.port';
import { SyncedLocationRegistrar } from 'src/domain/knowledge-base-sync/application/services/synced-location-registrar.service';
import { TeamCreditLimitExceededError } from 'src/iam/credit-limits/application/credit-limits.errors';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import type { EnsureCreditsAvailableQuery } from 'src/iam/quotas/application/use-cases/ensure-credits-available/ensure-credits-available.query';
import { AddSyncedLocationCommand } from './add-synced-location.command';
import { AddSyncedLocationUseCase } from './add-synced-location.use-case';

describe('AddSyncedLocationUseCase', () => {
  const command = new AddSyncedLocationCommand({
    knowledgeBaseId: KNOWLEDGE_BASE_ID,
    product: ConnectorProduct.MICROSOFT_365,
    location: ' https://municipality.sharepoint.com/sites/bauamt ',
  });

  function adding(
    options: {
      writable?: boolean;
      setUp?: boolean;
      connectorsEnabled?: boolean;
      creditDenial?: Error;
    } = {},
  ) {
    const repository = new InMemorySyncedLocationsRepository();
    const queued: SyncRunRequest[] = [];
    const admitted: unknown[] = [];
    const useCase = new AddSyncedLocationUseCase(
      {
        execute: () =>
          options.writable === false
            ? Promise.reject(new KnowledgeBaseNotFoundError(KNOWLEDGE_BASE_ID))
            : Promise.resolve({ id: KNOWLEDGE_BASE_ID, orgId: ORG_ID }),
      } as never,
      {
        execute: () =>
          options.setUp === false
            ? Promise.reject(
                new ConnectorNotSetUpError(ConnectorProduct.MICROSOFT_365),
              )
            : Promise.resolve({ id: CONNECTOR_ID }),
      } as never,
      new SyncedLocationRegistrar(repository, {
        enqueue: (runs: SyncRunRequest[]) => {
          queued.push(...runs);
          return Promise.resolve();
        },
      } as never),
      enabledProviders(options.connectorsEnabled ?? true),
      {
        execute: ({ principal }: EnsureCreditsAvailableQuery) => {
          admitted.push(principal);
          return options.creditDenial
            ? Promise.reject(options.creditDenial)
            : Promise.resolve();
        },
      } as never,
      createMockContextService(aUserContext({ orgId: ORG_ID })),
    );
    return { repository, useCase, queued, admitted };
  }

  it("adds the location through the organization's connector, once, and queues its first sync", async () => {
    const { repository, useCase, queued, admitted } = adding();

    const location = await useCase.execute(command);
    expect(admitted).toEqual([{ orgId: ORG_ID, userId: TEST_USER_ID }]);

    expect(location).toMatchObject({
      orgId: ORG_ID,
      knowledgeBaseId: KNOWLEDGE_BASE_ID,
      connectorId: CONNECTOR_ID,
      location: 'https://municipality.sharepoint.com/sites/bauamt',
      cursor: null,
    });
    await expect(useCase.execute(command)).rejects.toThrow(
      SyncedLocationAlreadyExistsError,
    );
    expect(repository.locations.size).toBe(1);
    expect(queued).toEqual([{ orgId: ORG_ID, locationId: location.id }]);
  });

  it.each([
    [
      'a user who may not change the knowledge base',
      { writable: false },
      KnowledgeBaseNotFoundError,
    ],
    [
      'an organization without the connector set up',
      { setUp: false },
      ConnectorNotSetUpError,
    ],
    [
      'connectors switched off',
      { connectorsEnabled: false },
      KnowledgeBaseSyncDisabledError,
    ],
    [
      'an organization whose credits for the month are used up',
      {
        creditDenial: new CreditBudgetExceededError({
          orgId: ORG_ID,
          creditsUsed: 1000,
          monthlyCredits: 1000,
        }),
      },
      CreditBudgetExceededError,
    ],
    [
      "a user whose team's credit limit is reached",
      {
        creditDenial: new TeamCreditLimitExceededError({
          teamId: ORG_ID,
          creditsUsed: 50,
          limit: 50,
        }),
      },
      TeamCreditLimitExceededError,
    ],
  ])('adds nothing for %s', async (_case, options, error) => {
    const { repository, useCase, queued } = adding(options);

    await expect(useCase.execute(command)).rejects.toThrow(error);
    expect(repository.locations.size).toBe(0);
    expect(queued).toEqual([]);
  });
});
