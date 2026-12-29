import { randomUUID, type UUID } from 'crypto';
import {
  aUserContext,
  createMockContextService,
} from 'src/common/context/testing/context.fixtures';
import { UserRole } from 'src/common/context/role.object';
import type { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import type { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { EnvironmentTeamNotFoundError } from 'src/domain/environments/application/environments.errors';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { EnvironmentAssignments } from 'src/domain/environments/domain/environment-assignments';
import { Team } from 'src/iam/teams/domain/team.entity';
import type { FindTeamsByIdsAndOrgIdUseCase } from 'src/iam/teams/application/use-cases/find-teams-by-ids-and-org-id/find-teams-by-ids-and-org-id.use-case';
import { UpdateEnvironmentCommand } from './update-environment.command';
import { UpdateEnvironmentUseCase } from './update-environment.use-case';

describe(UpdateEnvironmentUseCase.name, () => {
  const orgId = randomUUID();
  const ownTeam = new Team({ name: 'Hauptamt', orgId });
  const foreignTeamId = randomUUID();
  const environmentId = randomUUID();

  function setup() {
    const repository = {
      update: jest.fn((id: UUID, org: UUID, changes) =>
        Promise.resolve({
          status: 'ok',
          environment: new Environment({
            id,
            orgId: org,
            name: 'Ratsprotokolle',
            assignments: changes.assignments,
          }),
        }),
      ),
    };
    // Teams of other organizations are not found for this org.
    const findTeams = {
      execute: jest.fn(({ teamIds }: { teamIds: UUID[] }) =>
        Promise.resolve(teamIds.includes(ownTeam.id) ? [ownTeam] : []),
      ),
    };
    const useCase = new UpdateEnvironmentUseCase(
      repository as unknown as EnvironmentsRepository,
      { isOnline: () => false } as unknown as EnvironmentLinksRegistry,
      findTeams as unknown as FindTeamsByIdsAndOrgIdUseCase,
      createMockContextService(aUserContext({ orgId, role: UserRole.ADMIN })),
    );
    return { useCase, repository };
  }

  const assign = (teamIds: UUID[]) =>
    new UpdateEnvironmentCommand(environmentId, {
      assignments: new EnvironmentAssignments({ organization: false, teamIds }),
    });

  it('refuses to assign a team of another organization and writes nothing', async () => {
    const { useCase, repository } = setup();

    await expect(
      useCase.execute(assign([ownTeam.id, foreignTeamId])),
    ).rejects.toThrow(EnvironmentTeamNotFoundError);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it("assigns the organization's own teams", async () => {
    const { useCase } = setup();

    const { environment } = await useCase.execute(assign([ownTeam.id]));

    expect(environment.assignments.teamIds).toEqual([ownTeam.id]);
  });
});
