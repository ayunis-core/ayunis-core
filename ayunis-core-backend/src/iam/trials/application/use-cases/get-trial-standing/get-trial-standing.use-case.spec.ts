import { randomUUID } from 'crypto';
import type { GetCreditsConsumedQuery } from 'src/domain/usage/application/use-cases/get-credits-consumed/get-credits-consumed.query';
import type { GetCreditsConsumedUseCase } from 'src/domain/usage/application/use-cases/get-credits-consumed/get-credits-consumed.use-case';
import type { GetFirstAccessStartUseCase } from 'src/iam/subscriptions/application/use-cases/get-first-access-start/get-first-access-start.use-case';
import type { TrialRepository } from 'src/iam/trials/application/ports/trial.repository.port';
import { Trial } from 'src/iam/trials/domain/trial.entity';
import { GetTrialStandingQuery } from './get-trial-standing.query';
import { GetTrialStandingUseCase } from './get-trial-standing.use-case';

const orgId = randomUUID();
const countingSince = new Date('2026-03-01T00:00:00.000Z');

interface LedgerEntry {
  at: string;
  credits: number;
}

function standingOf(params: {
  trial: Trial | null;
  firstAccessStart?: string;
  ledger?: LedgerEntry[];
}) {
  const useCase = new GetTrialStandingUseCase(
    { findByOrgId: async () => params.trial } as unknown as TrialRepository,
    {
      execute: async () =>
        params.firstAccessStart ? new Date(params.firstAccessStart) : null,
    } as unknown as GetFirstAccessStartUseCase,
    {
      execute: async (query: GetCreditsConsumedQuery) => {
        return (params.ledger ?? [])
          .filter(
            ({ at }) =>
              new Date(at) >= query.from &&
              (!query.until || new Date(at) < query.until),
          )
          .reduce((sum, { credits }) => sum + credits, 0);
      },
    } as unknown as GetCreditsConsumedUseCase,
  );
  return { standing: useCase.execute(new GetTrialStandingQuery(orgId)) };
}

const trial = (creditAllowance = 15_000_000) =>
  new Trial({ orgId, creditAllowance, countingSince });

describe('GetTrialStandingUseCase', () => {
  it('reports no standing for an organization without a trial', async () => {
    expect(await standingOf({ trial: null }).standing).toBeNull();
  });

  it('counts recorded credits since counting started, across months, not messages', async () => {
    const standing = await standingOf({
      trial: trial(),
      ledger: [
        { at: '2026-02-28T23:59:59.000Z', credits: 9_000_000 },
        { at: '2026-03-01T00:00:00.000Z', credits: 4_000_000 },
        { at: '2026-04-15T09:00:00.000Z', credits: 6_000_000.25 },
      ],
    }).standing;

    expect(standing).toMatchObject({
      creditsUsed: 10_000_000.25,
      creditsRemaining: 4_999_999.75,
      endedBySubscription: false,
      exhausted: false,
    });
  });

  it('is exhausted once usage reaches the allowance, never going below zero', async () => {
    const standing = await standingOf({
      trial: trial(1_000),
      ledger: [{ at: '2026-03-02T10:00:00.000Z', credits: 1_250 }],
    }).standing;

    expect(standing).toMatchObject({
      creditsUsed: 1_250,
      creditsRemaining: 0,
      exhausted: true,
    });
  });

  it('is exhausted with an allowance of zero', async () => {
    expect(await standingOf({ trial: trial(0) }).standing).toMatchObject({
      creditsRemaining: 0,
      exhausted: true,
    });
  });

  it('ends at the start of the first subscription and stops counting there, with allowance left', async () => {
    const standing = await standingOf({
      trial: trial(),
      firstAccessStart: '2026-04-01T00:00:00.000Z',
      ledger: [
        { at: '2026-03-20T00:00:00.000Z', credits: 2_000 },
        { at: '2026-04-01T00:00:00.000Z', credits: 500_000 },
      ],
    }).standing;

    expect(standing).toMatchObject({
      creditsUsed: 2_000,
      creditsRemaining: 0,
      endedBySubscription: true,
      exhausted: true,
    });
  });

  it('counts nothing when the subscription started before counting started', async () => {
    const standing = await standingOf({
      trial: trial(),
      firstAccessStart: '2025-11-01T00:00:00.000Z',
      ledger: [{ at: '2026-03-10T00:00:00.000Z', credits: 70 }],
    }).standing;

    expect(standing).toMatchObject({
      creditsUsed: 0,
      creditsRemaining: 0,
      endedBySubscription: true,
      exhausted: true,
    });
  });
});
