import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import {
  aUserContext,
  createMockContextService,
} from 'src/common/context/testing/context.fixtures';
import type { NotifyUsersCommand } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.command';
import type { NotifyUsersUseCase } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.use-case';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import { OrgSkill } from 'src/domain/skills/domain/org-skill.entity';
import { PersonalSkill } from 'src/domain/skills/domain/personal-skill.entity';
import { TeamSkill } from 'src/domain/skills/domain/team-skill.entity';
import { WorkspaceSkill } from 'src/domain/skills/domain/workspace-skill.entity';
import type { FindAllUserIdsByTeamIdUseCase } from 'src/iam/teams/application/use-cases/find-all-user-ids-by-team-id/find-all-user-ids-by-team-id.use-case';
import type { FindTeamsByIdsAndOrgIdUseCase } from 'src/iam/teams/application/use-cases/find-teams-by-ids-and-org-id/find-teams-by-ids-and-org-id.use-case';
import { Team } from 'src/iam/teams/domain/team.entity';
import type { FindAllUserIdsByOrgIdUseCase } from 'src/iam/users/application/use-cases/find-all-user-ids-by-org-id/find-all-user-ids-by-org-id.use-case';
import { SkillMadeAvailableNotifier } from './skill-made-available-notifier.service';

describe(SkillMadeAvailableNotifier.name, () => {
  const orgId = randomUUID();
  const actor = randomUUID();
  const inBoth = randomUUID();
  const onlyInPlanning = randomUUID();
  const onlyInBuilding = randomUUID();
  const outsideTeams = randomUUID();
  const planning = new Team({ name: 'Stadtplanung', orgId });
  const building = new Team({ name: 'Bauamt', orgId });
  const members: Record<UUID, UUID[]> = {
    [planning.id]: [actor, inBoth, onlyInPlanning],
    [building.id]: [inBoth, onlyInBuilding],
  };
  const params = {
    name: 'Bürgerbriefe',
    shortDescription: 'Schreibt Antworten an Bürger.',
    instructions: 'Antworte freundlich.',
  };
  const teamSkill = (teamId: UUID) => new TeamSkill({ ...params, teamId });
  const orgSkill = () => new OrgSkill({ ...params, orgId });

  function setup() {
    const notifyUsers = { execute: jest.fn().mockResolvedValue([]) };
    const notifier = new SkillMadeAvailableNotifier(
      {
        execute: jest.fn(({ teamId }: { teamId: UUID }) =>
          Promise.resolve(members[teamId] ?? []),
        ),
      } as unknown as FindAllUserIdsByTeamIdUseCase,
      {
        execute: jest
          .fn()
          .mockResolvedValue([
            actor,
            inBoth,
            onlyInPlanning,
            onlyInBuilding,
            outsideTeams,
          ]),
      } as unknown as FindAllUserIdsByOrgIdUseCase,
      {
        execute: jest.fn(({ teamIds }: { teamIds: UUID[] }) =>
          Promise.resolve(
            [planning, building].filter(({ id }) => teamIds.includes(id)),
          ),
        ),
      } as unknown as FindTeamsByIdsAndOrgIdUseCase,
      notifyUsers as unknown as NotifyUsersUseCase,
      createMockContextService(aUserContext({ userId: actor, orgId })),
    );
    const sent = (): NotifyUsersCommand | undefined =>
      notifyUsers.execute.mock.calls[0]?.[0] as NotifyUsersCommand | undefined;
    return { notifier, notifyUsers, sent };
  }

  it('notifies every organization member but the creator of a new organization skill', async () => {
    const { notifier, sent } = setup();
    const skill = orgSkill();

    await notifier.notify(skill);

    expect(sent()).toMatchObject({
      userIds: [inBoth, onlyInPlanning, onlyInBuilding, outsideTeams],
      orgId,
      subject: { kind: NotificationSubject.SKILL, skillId: skill.id },
      headline: 'Neue Fähigkeit für Sie verfügbar',
      subheadline: 'Bürgerbriefe',
      body: 'Ihre Organisation hat die Fähigkeit „Bürgerbriefe“ für Sie hinzugefügt.',
    });
  });

  it('notifies the team members but the creator of a new team skill, naming the team', async () => {
    const { notifier, sent } = setup();

    await notifier.notify(teamSkill(planning.id));

    expect(sent()).toMatchObject({
      userIds: [inBoth, onlyInPlanning],
      body: 'Das Team „Stadtplanung“ hat die Fähigkeit „Bürgerbriefe“ für Sie hinzugefügt.',
    });
  });

  it('notifies only the members of the new team who were not in the previous one', async () => {
    const { notifier, sent } = setup();

    await notifier.notify(teamSkill(building.id), teamSkill(planning.id));

    expect(sent()?.userIds).toEqual([onlyInBuilding]);
  });

  it('notifies the organization members outside the team when a team skill moves to the organization', async () => {
    const { notifier, sent } = setup();

    await notifier.notify(orgSkill(), teamSkill(planning.id));

    expect(sent()?.userIds).toEqual([onlyInBuilding, outsideTeams]);
  });

  it('notifies nobody when an organization skill moves to a team', async () => {
    const { notifier, notifyUsers } = setup();

    await notifier.notify(teamSkill(building.id), orgSkill());

    expect(notifyUsers.execute).not.toHaveBeenCalled();
  });

  it('notifies nobody about personal and workspace skills', async () => {
    const { notifier, notifyUsers } = setup();

    await notifier.notify(new PersonalSkill({ ...params, userId: actor }));
    await notifier.notify(
      new WorkspaceSkill({ ...params, workspaceId: randomUUID() }),
    );

    expect(notifyUsers.execute).not.toHaveBeenCalled();
  });

  it('does not fail when the notifications cannot be sent', async () => {
    const { notifier, notifyUsers } = setup();
    notifyUsers.execute.mockRejectedValue(new Error('db down'));

    await expect(notifier.notify(orgSkill())).resolves.toBeUndefined();
  });
});
