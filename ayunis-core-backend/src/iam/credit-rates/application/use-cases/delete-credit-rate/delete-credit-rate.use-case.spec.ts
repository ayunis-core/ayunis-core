import type { UUID } from 'crypto';
import {
  CreditRateInUseError,
  CreditRateNotFoundError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
import type {
  CreditRateDeletion,
  CreditRateRepository,
} from 'src/iam/credit-rates/application/ports/credit-rate.repository.port';
import type { OrgCreditRateRepository } from 'src/iam/credit-rates/application/ports/org-credit-rate.repository.port';
import { DeleteCreditRateCommand } from './delete-credit-rate.command';
import { DeleteCreditRateUseCase } from './delete-credit-rate.use-case';

const CREDIT_RATE_ID = '33333333-3333-4333-8333-333333333333' as UUID;

describe('DeleteCreditRateUseCase', () => {
  const run = (deletion: CreditRateDeletion, orgCount = 0) =>
    new DeleteCreditRateUseCase(
      {
        delete: () => Promise.resolve(deletion),
      } as unknown as CreditRateRepository,
      {
        countOrgsByCreditRateId: () => Promise.resolve(orgCount),
      } as unknown as OrgCreditRateRepository,
    ).execute(new DeleteCreditRateCommand(CREDIT_RATE_ID));

  it('refuses deleting a credit rate orgs have and names how many', async () => {
    const refusal = run('assigned', 3);

    await expect(refusal).rejects.toThrow(CreditRateInUseError);
    await expect(refusal).rejects.toMatchObject({
      code: 'CREDIT_RATE_IN_USE',
      statusCode: 409,
      metadata: { creditRateId: CREDIT_RATE_ID, orgCount: 3 },
    });
  });

  it('reports an unknown credit rate', async () => {
    await expect(run('not-found')).rejects.toThrow(CreditRateNotFoundError);
  });
});
