import type { UUID } from 'crypto';
import type { GetInvitesByOrgUseCase } from 'src/iam/invites/application/use-cases/get-invites-by-org/get-invites-by-org.use-case';
import { GetInvitesByOrgQuery } from 'src/iam/invites/application/use-cases/get-invites-by-org/get-invites-by-org.query';
import type { FindUsersByOrgIdUseCase } from 'src/iam/users/application/use-cases/find-users-by-org-id/find-users-by-org-id.use-case';
import { FindUsersByOrgIdQuery } from 'src/iam/users/application/use-cases/find-users-by-org-id/find-users-by-org-id.query';

import type { SeatUsage } from 'src/iam/subscriptions/domain/seat-allocation';

// One query after the other: they share the caller's transaction connection.
export async function countSeatUsage(
  { orgId, requestingUserId }: { orgId: UUID; requestingUserId: UUID },
  getInvitesByOrgUseCase: GetInvitesByOrgUseCase,
  findUsersByOrgIdUseCase: FindUsersByOrgIdUseCase,
): Promise<SeatUsage> {
  const invites = await getInvitesByOrgUseCase.execute(
    new GetInvitesByOrgQuery({ orgId, requestingUserId, onlyOpen: true }),
  );
  const users = await findUsersByOrgIdUseCase.execute(
    new FindUsersByOrgIdQuery({
      orgId,
      pagination: { limit: 1000, offset: 0 },
    }),
  );
  return {
    users: users.total ?? users.data.length,
    openInvites: invites.total ?? invites.data.length,
  };
}
