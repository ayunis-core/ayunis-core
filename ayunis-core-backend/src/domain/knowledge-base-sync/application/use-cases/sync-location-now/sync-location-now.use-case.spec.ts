import { randomUUID, type UUID } from 'crypto';
import {
  aUserContext,
  createMockContextService,
  TEST_USER_ID,
} from 'src/common/context/testing/context.fixtures';
import { KnowledgeBaseNotFoundError } from 'src/domain/knowledge-bases/application/knowledge-bases.errors';
import {
  KnowledgeBaseSyncDisabledError,
  SyncedLocationNotFoundError,
} from 'src/domain/knowledge-base-sync/application/knowledge-base-sync.errors';
import type { SyncRunRequest } from 'src/domain/knowledge-base-sync/application/ports/sync-runs.port';
import {
  createSyncHarness,
  enabledProviders,
  KNOWLEDGE_BASE_ID,
  ORG_ID,
} from 'src/domain/knowledge-base-sync/application/testing/knowledge-base-sync.fixtures';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import { UserCreditLimitExceededError } from 'src/iam/credit-limits/application/credit-limits.errors';
import type { EnsureCreditsAvailableQuery } from 'src/iam/quotas/application/use-cases/ensure-credits-available/ensure-credits-available.query';
import { SyncLocationNowUseCase } from './sync-location-now.use-case';

describe('SyncLocationNowUseCase', () => {
  const harness = createSyncHarness();
  let queued: SyncRunRequest[] = [];
  let admitted: unknown[] = [];
  beforeEach(() => {
    queued = [];
    admitted = [];
  });

  function syncNow(
    options: {
      orgId?: UUID;
      knowledgeBaseId?: UUID;
      writable?: boolean;
      connectorsEnabled?: boolean;
      creditDenial?: Error;
    } = {},
  ) {
    return new SyncLocationNowUseCase(
      harness.repository,
      {
        execute: () =>
          options.writable === false
            ? Promise.reject(new KnowledgeBaseNotFoundError(KNOWLEDGE_BASE_ID))
            : Promise.resolve(),
      } as never,
      {
        enqueue: (runs: SyncRunRequest[]) => {
          queued.push(...runs);
          return Promise.resolve();
        },
      } as never,
      createMockContextService(
        aUserContext({ orgId: options.orgId ?? ORG_ID }),
      ),
      enabledProviders(options.connectorsEnabled ?? true),
      {
        execute: ({ principal }: EnsureCreditsAvailableQuery) => {
          admitted.push(principal);
          return options.creditDenial
            ? Promise.reject(options.creditDenial)
            : Promise.resolve();
        },
      } as never,
    ).execute({
      knowledgeBaseId: options.knowledgeBaseId ?? KNOWLEDGE_BASE_ID,
      locationId: harness.location.id,
    });
  }

  it('queues a sync of the location for a user who may change its knowledge base', async () => {
    await syncNow();

    expect(queued).toEqual([
      { orgId: ORG_ID, locationId: harness.location.id },
    ]);
    expect(admitted).toEqual([{ orgId: ORG_ID, userId: TEST_USER_ID }]);
  });

  it.each([
    [
      "the organization's credits are used up",
      new CreditBudgetExceededError({
        orgId: ORG_ID,
        creditsUsed: 1000,
        monthlyCredits: 1000,
      }),
    ],
    [
      "the user's credit limit is reached",
      new UserCreditLimitExceededError({
        userId: TEST_USER_ID,
        creditsUsed: 50,
        limit: 50,
      }),
    ],
  ])('is refused while %s, queueing nothing', async (_case, refusal) => {
    await expect(syncNow({ creditDenial: refusal })).rejects.toBe(refusal);
    expect(queued).toEqual([]);
  });

  it('queues nothing for a user who may only read the knowledge base', async () => {
    await expect(syncNow({ writable: false })).rejects.toBeInstanceOf(
      KnowledgeBaseNotFoundError,
    );
    expect(queued).toEqual([]);
  });

  it('does not reveal a location of another organization', async () => {
    await expect(syncNow({ orgId: randomUUID() })).rejects.toBeInstanceOf(
      SyncedLocationNotFoundError,
    );
    expect(queued).toEqual([]);
  });

  it('does not reveal a location through another knowledge base', async () => {
    await expect(
      syncNow({ knowledgeBaseId: randomUUID() }),
    ).rejects.toBeInstanceOf(SyncedLocationNotFoundError);
    expect(queued).toEqual([]);
  });

  it('is not available while connectors are switched off', async () => {
    await expect(syncNow({ connectorsEnabled: false })).rejects.toBeInstanceOf(
      KnowledgeBaseSyncDisabledError,
    );
    expect(queued).toEqual([]);
  });
});
