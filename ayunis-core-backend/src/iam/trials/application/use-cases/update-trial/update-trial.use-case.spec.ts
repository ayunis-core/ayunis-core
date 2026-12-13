import { UpdateTrialUseCase } from './update-trial.use-case';
import { UpdateTrialCommand } from './update-trial.command';
import { Trial } from 'src/iam/trials/domain/trial.entity';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { TrialNotFoundError } from 'src/iam/trials/application/trial.errors';
import type { TrialChanges } from 'src/iam/trials/application/ports/trial.repository.port';
import type { UUID } from 'crypto';

const orgId = '11111111-1111-1111-1111-111111111111' as UUID;
const userId = '22222222-2222-2222-2222-222222222222' as UUID;

describe('UpdateTrialUseCase', () => {
  const repository = { update: jest.fn() };
  const store: Record<string, unknown> = {};
  const context = { get: jest.fn((key: string) => store[key]) };
  const useCase = new UpdateTrialUseCase(repository as never, context as never);

  const setStore = (values: Record<string, unknown>) => {
    for (const key of Object.keys(store)) delete store[key];
    Object.assign(store, values);
  };
  const changes = () => repository.update.mock.calls[0][1] as TrialChanges;

  beforeEach(() => {
    jest.clearAllMocks();
    setStore({
      userId,
      orgId,
      role: UserRole.ADMIN,
      systemRole: SystemRole.SUPER_ADMIN,
    });
    repository.update.mockImplementation(
      async (id: UUID, update: TrialChanges) =>
        new Trial({
          orgId: id,
          creditAllowance: update.creditAllowance ?? 15_000_000,
        }),
    );
  });

  it('changes the allowance without restarting the count', async () => {
    const result = await useCase.execute(
      new UpdateTrialCommand({ orgId, creditAllowance: 20_000_000 }),
    );

    expect(result.creditAllowance).toBe(20_000_000);
    expect(changes()).toEqual({
      creditAllowance: 20_000_000,
      countingSince: undefined,
    });
  });

  it('restarts the count from now on a usage reset and keeps the allowance', async () => {
    const before = new Date();

    await useCase.execute(new UpdateTrialCommand({ orgId, resetUsage: true }));

    expect(changes().creditAllowance).toBeUndefined();
    expect(changes().countingSince!.getTime()).toBeGreaterThanOrEqual(
      before.getTime(),
    );
  });

  it('throws when the organization has no trial', async () => {
    repository.update.mockResolvedValue(null);

    await expect(
      useCase.execute(new UpdateTrialCommand({ orgId, creditAllowance: 50 })),
    ).rejects.toBeInstanceOf(TrialNotFoundError);
  });

  it('rejects an org admin without super-admin privileges', async () => {
    setStore({
      userId,
      orgId,
      role: UserRole.ADMIN,
      systemRole: SystemRole.CUSTOMER,
    });

    await expect(
      useCase.execute(new UpdateTrialCommand({ orgId, creditAllowance: 50 })),
    ).rejects.toBeInstanceOf(UnauthorizedAccessError);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('rejects an api-key context even if a system role leaked into the store', async () => {
    setStore({ apiKeyId: userId, orgId, systemRole: SystemRole.SUPER_ADMIN });

    await expect(
      useCase.execute(new UpdateTrialCommand({ orgId, creditAllowance: 50 })),
    ).rejects.toBeInstanceOf(UnauthorizedAccessError);
    expect(repository.update).not.toHaveBeenCalled();
  });
});
