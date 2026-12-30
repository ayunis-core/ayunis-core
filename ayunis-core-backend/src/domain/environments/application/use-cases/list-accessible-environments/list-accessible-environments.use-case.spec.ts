import type { UUID } from 'crypto';
import { UserRole } from 'src/common/context/role.object';
import { SystemRole } from 'src/common/context/system-role.enum';
import type { ContextService } from 'src/common/context/services/context.service';
import { FeatureFlag } from 'src/config/feature-flag';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/testing/feature-flags.fixtures';
import { AccessibleEnvironmentsService } from 'src/domain/environments/application/services/accessible-environments.service';
import { ListAccessibleEnvironmentsUseCase } from './list-accessible-environments.use-case';

const ORG_ID = '11111111-1111-4111-8111-111111111111' as UUID;
const USER_ID = '22222222-2222-4222-8222-222222222222' as UUID;
const TEAM_ID = '33333333-3333-4333-8333-333333333333' as UUID;
const RATSPROTOKOLLE = new Environment({
  id: 'aaaaaaaa-0000-4000-8000-000000000001',
  orgId: ORG_ID,
  name: 'Ratsprotokolle',
});
const BAUAKTEN = new Environment({
  id: 'bbbbbbbb-0000-4000-8000-000000000002',
  orgId: ORG_ID,
  name: 'Bauakten',
});

function setup(flagOn: boolean) {
  const findAssigned = jest.fn((orgId: UUID, teamIds: UUID[]) =>
    Promise.resolve(
      orgId === ORG_ID && teamIds.includes(TEAM_ID)
        ? [RATSPROTOKOLLE, BAUAKTEN]
        : [],
    ),
  );
  const accessibleEnvironments = new AccessibleEnvironmentsService(
    { findAssigned } as never,
    {
      execute: () => Promise.resolve({ orgId: ORG_ID, teamIds: [TEAM_ID] }),
    } as never,
    createResolveFeatureFlagsUseCase({
      [ORG_ID]: flagOn ? [FeatureFlag.RemoteEnvironments] : [],
    }),
    {
      get: (key: string) =>
        ({
          userId: USER_ID,
          orgId: ORG_ID,
          role: UserRole.USER,
          systemRole: SystemRole.CUSTOMER,
        })[key],
    } as unknown as ContextService,
  );
  const useCase = new ListAccessibleEnvironmentsUseCase(
    accessibleEnvironments,
    { isOnline: (id: UUID) => id === RATSPROTOKOLLE.id } as never,
  );
  return { useCase, findAssigned };
}

describe('ListAccessibleEnvironmentsUseCase', () => {
  it("lists the environments of the user's teams with whether each is online", async () => {
    const { useCase } = setup(true);

    expect(await useCase.execute()).toEqual([
      { environment: RATSPROTOKOLLE, online: true },
      { environment: BAUAKTEN, online: false },
    ]);
  });

  it('lists none while remote environments are off for the organization', async () => {
    const { useCase, findAssigned } = setup(false);

    expect(await useCase.execute()).toEqual([]);
    expect(findAssigned).not.toHaveBeenCalled();
  });
});
