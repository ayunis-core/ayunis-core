import type { InvitesRepository } from 'src/iam/invites/application/ports/invites.repository.port';
import { DeleteExpiredInvitesUseCase } from './delete-expired-invites.use-case';

describe('DeleteExpiredInvitesUseCase', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('deletes only pending invites that expired more than 30 days ago', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-21T05:00:00.000Z'));
    const invitesRepository = {
      deletePendingExpiredBefore: jest.fn().mockResolvedValue(4),
    };
    const useCase = new DeleteExpiredInvitesUseCase(
      invitesRepository as unknown as InvitesRepository,
    );

    const deleted = await useCase.execute();

    expect(deleted).toBe(4);
    expect(invitesRepository.deletePendingExpiredBefore).toHaveBeenCalledWith(
      new Date('2026-11-21T05:00:00.000Z'),
    );
  });
});
