import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { escapeMarkdown } from 'src/common/util/markdown.util';
import { NotifyUsersCommand } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.command';
import { NotifyUsersUseCase } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.use-case';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import { OrgSkill } from 'src/domain/skills/domain/org-skill.entity';
import { PersonalSkill } from 'src/domain/skills/domain/personal-skill.entity';
import type { CollectiveSkill, Skill } from 'src/domain/skills/domain/skill';
import { TeamSkill } from 'src/domain/skills/domain/team-skill.entity';
import { FindAllUserIdsByTeamIdQuery } from 'src/iam/teams/application/use-cases/find-all-user-ids-by-team-id/find-all-user-ids-by-team-id.query';
import { FindAllUserIdsByTeamIdUseCase } from 'src/iam/teams/application/use-cases/find-all-user-ids-by-team-id/find-all-user-ids-by-team-id.use-case';
import { FindTeamsByIdsAndOrgIdUseCase } from 'src/iam/teams/application/use-cases/find-teams-by-ids-and-org-id/find-teams-by-ids-and-org-id.use-case';
import { FindAllUserIdsByOrgIdQuery } from 'src/iam/users/application/use-cases/find-all-user-ids-by-org-id/find-all-user-ids-by-org-id.query';
import { FindAllUserIdsByOrgIdUseCase } from 'src/iam/users/application/use-cases/find-all-user-ids-by-org-id/find-all-user-ids-by-org-id.use-case';

/**
 * Tells users in their inbox that a skill was made available to them: the
 * members of its team or organization, except the caller and, for a moved
 * skill, everyone who could already use it.
 */
@Injectable()
export class SkillMadeAvailableNotifier {
  private readonly logger = new Logger(SkillMadeAvailableNotifier.name);

  constructor(
    private readonly findTeamUserIds: FindAllUserIdsByTeamIdUseCase,
    private readonly findOrgUserIds: FindAllUserIdsByOrgIdUseCase,
    private readonly findTeams: FindTeamsByIdsAndOrgIdUseCase,
    private readonly notifyUsersUseCase: NotifyUsersUseCase,
    private readonly contextService: ContextService,
  ) {}

  /**
   * Best effort: the skill is already saved, so a notification that cannot
   * be sent must not fail the request.
   */
  async notify(skill: Skill, previous?: Skill): Promise<void> {
    if (!(skill instanceof TeamSkill || skill instanceof OrgSkill)) return;
    try {
      await this.send(skill, previous);
    } catch (error) {
      this.logger.error(
        { skillId: skill.id, err: error as Error },
        'Could not notify the users the skill was made available to',
      );
    }
  }

  private async send(skill: CollectiveSkill, previous?: Skill): Promise<void> {
    const { userId, orgId } = getRequiredUserContext(this.contextService);
    const [audience, previousAudience] = await Promise.all([
      this.audienceOf(skill),
      previous ? this.audienceOf(previous) : [],
    ]);
    const excluded = new Set([userId, ...previousAudience]);
    const userIds = audience.filter((id) => !excluded.has(id));
    if (userIds.length === 0) return;

    // German, like the other texts the backend writes to users. The name stays
    // out of the headline because skill names may be longer than one.
    await this.notifyUsersUseCase.execute(
      new NotifyUsersCommand({
        userIds,
        orgId,
        subject: { kind: NotificationSubject.SKILL, skillId: skill.id },
        headline: 'Neue Fähigkeit für Sie verfügbar',
        subheadline: skill.name,
        body: `${await this.addedBy(skill, orgId)} hat die Fähigkeit „${escapeMarkdown(skill.name)}“ für Sie hinzugefügt.`,
      }),
    );
  }

  private audienceOf(skill: Skill): Promise<UUID[]> {
    if (skill instanceof TeamSkill) {
      return this.findTeamUserIds.execute(
        new FindAllUserIdsByTeamIdQuery(skill.teamId),
      );
    }
    if (skill instanceof OrgSkill) {
      return this.findOrgUserIds.execute(
        new FindAllUserIdsByOrgIdQuery(skill.orgId),
      );
    }
    if (skill instanceof PersonalSkill) return Promise.resolve([skill.userId]);
    return Promise.resolve([]);
  }

  private async addedBy(skill: CollectiveSkill, orgId: UUID): Promise<string> {
    if (skill instanceof OrgSkill) return 'Ihre Organisation';
    const teams = await this.findTeams.execute({
      teamIds: [skill.teamId],
      orgId,
    });
    const team = teams.at(0);
    if (!team) throw new Error(`Team ${skill.teamId} not found`);
    return `Das Team „${escapeMarkdown(team.name)}“`;
  }
}
