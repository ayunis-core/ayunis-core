import type { UUID } from 'crypto';
import { UserRole } from 'src/common/context/role.object';
import { SystemRole } from 'src/common/context/system-role.enum';
import type { ContextService } from 'src/common/context/services/context.service';
import { FeatureFlag } from 'src/config/feature-flag';
import { AccessibleEnvironmentsService } from 'src/domain/environments/application/services/accessible-environments.service';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/testing/feature-flags.fixtures';
import { GetEnvironmentAvailabilityQuery } from './get-environment-availability.query';
import { GetEnvironmentAvailabilityUseCase } from './get-environment-availability.use-case';

const ORG_ID = '11111111-1111-4111-8111-111111111111' as UUID;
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
const OTHER_TEAMS = 'cccccccc-0000-4000-8000-000000000003' as UUID;

function setup(flagOn: boolean) {
  const accessibleEnvironments = new AccessibleEnvironmentsService(
    {
      findAssigned: () => Promise.resolve([RATSPROTOKOLLE, BAUAKTEN]),
    } as never,
    {
      execute: () => Promise.resolve({ orgId: ORG_ID, teamIds: [TEAM_ID] }),
    } as never,
    createResolveFeatureFlagsUseCase({
      [ORG_ID]: flagOn ? [FeatureFlag.RemoteEnvironments] : [],
    }),
    {
      get: (key: string) =>
        ({
          userId: '22222222-2222-4222-8222-222222222222',
          orgId: ORG_ID,
          role: UserRole.USER,
          systemRole: SystemRole.CUSTOMER,
        })[key],
    } as unknown as ContextService,
  );
  const useCase = new GetEnvironmentAvailabilityUseCase(
    accessibleEnvironments,
    { isOnline: (id: UUID) => id === RATSPROTOKOLLE.id } as never,
  );
  return (id: UUID) => useCase.execute(new GetEnvironmentAvailabilityQuery(id));
}

describe('GetEnvironmentAvailabilityUseCase', () => {
  it('tells an environment the user may use apart by whether it is online', async () => {
    const availability = setup(true);

    expect(await availability(RATSPROTOKOLLE.id)).toEqual({
      status: 'online',
      environment: RATSPROTOKOLLE,
    });
    expect(await availability(BAUAKTEN.id)).toEqual({
      status: 'offline',
      environment: BAUAKTEN,
    });
  });

  it('reports an environment of other teams as not accessible', async () => {
    expect(await setup(true)(OTHER_TEAMS)).toEqual({
      status: 'not_accessible',
    });
  });

  it('reports disabled, not "not accessible", while remote environments are off', async () => {
    expect(await setup(false)(RATSPROTOKOLLE.id)).toEqual({
      status: 'disabled',
    });
  });
});
