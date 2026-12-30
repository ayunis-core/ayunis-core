import type { UUID } from 'crypto';
import type { ContextService } from 'src/common/context/services/context.service';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import { EnvironmentAssignments } from 'src/domain/environments/domain/environment-assignments';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import {
  CanAudienceUseEnvironmentQuery,
  type EnvironmentAudience,
} from './can-audience-use-environment.query';
import { CanAudienceUseEnvironmentUseCase } from './can-audience-use-environment.use-case';

const ORG_ID = '11111111-1111-4111-8111-111111111111' as UUID;
const USER_ID = '22222222-2222-4222-8222-222222222222' as UUID;
const MAIN_OFFICE = '33333333-3333-4333-8333-333333333333' as UUID;
const BUILDING_OFFICE = '44444444-4444-4444-8444-444444444444' as UUID;

function setup(assignments: EnvironmentAssignments, userTeamIds: UUID[]) {
  const environment = new Environment({
    orgId: ORG_ID,
    name: 'Ratsprotokolle',
    assignments,
  });
  const useCase = new CanAudienceUseEnvironmentUseCase(
    {
      findByIdInOrg: (id: UUID, orgId: UUID) =>
        Promise.resolve(
          id === environment.id && orgId === ORG_ID ? environment : null,
        ),
    } as never,
    {
      execute: () => Promise.resolve({ orgId: ORG_ID, teamIds: userTeamIds }),
    } as never,
    {
      get: jest.fn(getFromUserContext({ userId: USER_ID, orgId: ORG_ID })),
    } as unknown as ContextService,
  );
  return (audience: EnvironmentAudience, id: UUID = environment.id) =>
    useCase.execute(new CanAudienceUseEnvironmentQuery(id, audience));
}

describe('CanAudienceUseEnvironmentUseCase', () => {
  const mainOfficeOnly = new EnvironmentAssignments({
    organization: false,
    teamIds: [MAIN_OFFICE],
  });

  it('lets only the assigned team, and its members, use an environment of a team', async () => {
    const member = setup(mainOfficeOnly, [MAIN_OFFICE]);
    const outsider = setup(mainOfficeOnly, [BUILDING_OFFICE]);

    expect(await member({ type: 'team', teamId: MAIN_OFFICE })).toBe(true);
    expect(await member({ type: 'team', teamId: BUILDING_OFFICE })).toBe(false);
    expect(await member({ type: 'org' })).toBe(false);
    expect(await member({ type: 'user' })).toBe(true);
    expect(await outsider({ type: 'user' })).toBe(false);
  });

  it('lets every audience use an environment of the whole organization', async () => {
    const canUse = setup(
      new EnvironmentAssignments({ organization: true, teamIds: [] }),
      [],
    );

    expect(await canUse({ type: 'org' })).toBe(true);
    expect(await canUse({ type: 'team', teamId: BUILDING_OFFICE })).toBe(true);
    expect(await canUse({ type: 'user' })).toBe(true);
  });

  it("refuses an environment that isn't the organization's", async () => {
    const canUse = setup(
      new EnvironmentAssignments({ organization: true, teamIds: [] }),
      [],
    );

    expect(
      await canUse({ type: 'org' }, '55555555-5555-4555-8555-555555555555'),
    ).toBe(false);
  });
});
