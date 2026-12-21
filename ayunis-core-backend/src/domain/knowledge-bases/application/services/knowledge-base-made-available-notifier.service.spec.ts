import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import {
  aUserContext,
  createMockContextService,
} from 'src/common/context/testing/context.fixtures';
import { OrgKnowledgeBase } from 'src/domain/knowledge-bases/domain/org-knowledge-base.entity';
import { PersonalKnowledgeBase } from 'src/domain/knowledge-bases/domain/personal-knowledge-base.entity';
import { TeamKnowledgeBase } from 'src/domain/knowledge-bases/domain/team-knowledge-base.entity';
import { WorkspaceKnowledgeBase } from 'src/domain/knowledge-bases/domain/workspace-knowledge-base.entity';
import type { NotifyUsersCommand } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.command';
import type { NotifyUsersUseCase } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.use-case';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import type { FindAllUserIdsByTeamIdUseCase } from 'src/iam/teams/application/use-cases/find-all-user-ids-by-team-id/find-all-user-ids-by-team-id.use-case';
import type { FindTeamsByIdsAndOrgIdUseCase } from 'src/iam/teams/application/use-cases/find-teams-by-ids-and-org-id/find-teams-by-ids-and-org-id.use-case';
import { Team } from 'src/iam/teams/domain/team.entity';
import type { FindAllUserIdsByOrgIdUseCase } from 'src/iam/users/application/use-cases/find-all-user-ids-by-org-id/find-all-user-ids-by-org-id.use-case';
import { KnowledgeBaseMadeAvailableNotifier } from './knowledge-base-made-available-notifier.service';

describe(KnowledgeBaseMadeAvailableNotifier.name, () => {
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
  const params = { name: 'Satzungen und Verordnungen', orgId };
  const teamKnowledgeBase = (teamId: UUID) =>
    new TeamKnowledgeBase({ ...params, teamId });
  const orgKnowledgeBase = () => new OrgKnowledgeBase(params);

  function setup() {
    const notifyUsers = { execute: jest.fn().mockResolvedValue([]) };
    const notifier = new KnowledgeBaseMadeAvailableNotifier(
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

  it('notifies every organization member but the creator of a new organization knowledge base', async () => {
    const { notifier, sent } = setup();
    const knowledgeBase = orgKnowledgeBase();

    await notifier.notify(knowledgeBase);

    expect(sent()).toMatchObject({
      userIds: [inBoth, onlyInPlanning, onlyInBuilding, outsideTeams],
      orgId,
      subject: {
        kind: NotificationSubject.KNOWLEDGE_BASE,
        knowledgeBaseId: knowledgeBase.id,
      },
      headline: 'Neue Wissenssammlung für Sie verfügbar',
      subheadline: 'Satzungen und Verordnungen',
      body: 'Ihre Organisation hat die Wissenssammlung „Satzungen und Verordnungen“ für Sie hinzugefügt.',
    });
  });

  it('notifies the team members but the creator of a new team knowledge base, naming the team', async () => {
    const { notifier, sent } = setup();

    await notifier.notify(teamKnowledgeBase(planning.id));

    expect(sent()).toMatchObject({
      userIds: [inBoth, onlyInPlanning],
      body: 'Das Team „Stadtplanung“ hat die Wissenssammlung „Satzungen und Verordnungen“ für Sie hinzugefügt.',
    });
  });

  it('notifies only the members of the new team who were not in the previous one', async () => {
    const { notifier, sent } = setup();

    await notifier.notify(
      teamKnowledgeBase(building.id),
      teamKnowledgeBase(planning.id),
    );

    expect(sent()?.userIds).toEqual([onlyInBuilding]);
  });

  it('notifies the organization members outside the team when a team knowledge base moves to the organization', async () => {
    const { notifier, sent } = setup();

    await notifier.notify(orgKnowledgeBase(), teamKnowledgeBase(planning.id));

    expect(sent()?.userIds).toEqual([onlyInBuilding, outsideTeams]);
  });

  it('notifies nobody when an organization knowledge base moves to a team', async () => {
    const { notifier, notifyUsers } = setup();

    await notifier.notify(teamKnowledgeBase(building.id), orgKnowledgeBase());

    expect(notifyUsers.execute).not.toHaveBeenCalled();
  });

  it('notifies the whole new audience but the mover when a personal knowledge base moves to a team', async () => {
    const { notifier, sent } = setup();

    await notifier.notify(
      teamKnowledgeBase(building.id),
      new PersonalKnowledgeBase({ ...params, userId: actor }),
    );

    expect(sent()?.userIds).toEqual([inBoth, onlyInBuilding]);
  });

  it('notifies nobody about personal and workspace knowledge bases', async () => {
    const { notifier, notifyUsers } = setup();

    await notifier.notify(
      new PersonalKnowledgeBase({ ...params, userId: actor }),
    );
    await notifier.notify(
      new WorkspaceKnowledgeBase({ ...params, workspaceId: randomUUID() }),
    );

    expect(notifyUsers.execute).not.toHaveBeenCalled();
  });

  it('does not fail when the notifications cannot be sent', async () => {
    const { notifier, notifyUsers } = setup();
    notifyUsers.execute.mockRejectedValue(new Error('db down'));

    await expect(notifier.notify(orgKnowledgeBase())).resolves.toBeUndefined();
  });
});
