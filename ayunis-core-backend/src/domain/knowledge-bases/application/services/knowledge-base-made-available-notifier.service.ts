import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { escapeMarkdown } from 'src/common/util/markdown.util';
import { AbstractCollectiveKnowledgeBase } from 'src/domain/knowledge-bases/domain/collective-knowledge-base.entity';
import type {
  CollectiveKnowledgeBase,
  KnowledgeBase,
} from 'src/domain/knowledge-bases/domain/knowledge-base';
import { OrgKnowledgeBase } from 'src/domain/knowledge-bases/domain/org-knowledge-base.entity';
import { PersonalKnowledgeBase } from 'src/domain/knowledge-bases/domain/personal-knowledge-base.entity';
import { TeamKnowledgeBase } from 'src/domain/knowledge-bases/domain/team-knowledge-base.entity';
import { NotifyUsersCommand } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.command';
import { NotifyUsersUseCase } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.use-case';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import { FindAllUserIdsByTeamIdQuery } from 'src/iam/teams/application/use-cases/find-all-user-ids-by-team-id/find-all-user-ids-by-team-id.query';
import { FindAllUserIdsByTeamIdUseCase } from 'src/iam/teams/application/use-cases/find-all-user-ids-by-team-id/find-all-user-ids-by-team-id.use-case';
import { FindTeamsByIdsAndOrgIdUseCase } from 'src/iam/teams/application/use-cases/find-teams-by-ids-and-org-id/find-teams-by-ids-and-org-id.use-case';
import { FindAllUserIdsByOrgIdQuery } from 'src/iam/users/application/use-cases/find-all-user-ids-by-org-id/find-all-user-ids-by-org-id.query';
import { FindAllUserIdsByOrgIdUseCase } from 'src/iam/users/application/use-cases/find-all-user-ids-by-org-id/find-all-user-ids-by-org-id.use-case';

/**
 * Tells users in their inbox that a knowledge base was made available to
 * them: the members of its team or organization, except the caller and, for a
 * moved knowledge base, everyone who could already read it.
 */
@Injectable()
export class KnowledgeBaseMadeAvailableNotifier {
  private readonly logger = new Logger(KnowledgeBaseMadeAvailableNotifier.name);

  constructor(
    private readonly findTeamUserIds: FindAllUserIdsByTeamIdUseCase,
    private readonly findOrgUserIds: FindAllUserIdsByOrgIdUseCase,
    private readonly findTeams: FindTeamsByIdsAndOrgIdUseCase,
    private readonly notifyUsersUseCase: NotifyUsersUseCase,
    private readonly contextService: ContextService,
  ) {}

  /**
   * Best effort: the knowledge base is already saved, so a notification that
   * cannot be sent must not fail the request.
   */
  async notify(
    knowledgeBase: KnowledgeBase,
    previous?: KnowledgeBase,
  ): Promise<void> {
    if (!(knowledgeBase instanceof AbstractCollectiveKnowledgeBase)) return;
    try {
      await this.send(knowledgeBase, previous);
    } catch (error) {
      this.logger.error(
        { knowledgeBaseId: knowledgeBase.id, err: error as Error },
        'Could not notify the users the knowledge base was made available to',
      );
    }
  }

  private async send(
    knowledgeBase: CollectiveKnowledgeBase,
    previous?: KnowledgeBase,
  ): Promise<void> {
    const { userId, orgId } = getRequiredUserContext(this.contextService);
    const [audience, previousAudience] = await Promise.all([
      this.audienceOf(knowledgeBase),
      previous ? this.audienceOf(previous) : [],
    ]);
    const excluded = new Set([userId, ...previousAudience]);
    const userIds = audience.filter((id) => !excluded.has(id));
    if (userIds.length === 0) return;

    // German, like the other texts the backend writes to users. The name stays
    // out of the headline because knowledge base names may be longer than one.
    await this.notifyUsersUseCase.execute(
      new NotifyUsersCommand({
        userIds,
        orgId,
        subject: {
          kind: NotificationSubject.KNOWLEDGE_BASE,
          knowledgeBaseId: knowledgeBase.id,
        },
        headline: 'Neue Wissenssammlung für Sie verfügbar',
        subheadline: knowledgeBase.name,
        body: `${await this.addedBy(knowledgeBase, orgId)} hat die Wissenssammlung „${escapeMarkdown(knowledgeBase.name)}“ für Sie hinzugefügt.`,
      }),
    );
  }

  private audienceOf(knowledgeBase: KnowledgeBase): Promise<UUID[]> {
    if (knowledgeBase instanceof TeamKnowledgeBase) {
      return this.findTeamUserIds.execute(
        new FindAllUserIdsByTeamIdQuery(knowledgeBase.teamId),
      );
    }
    if (knowledgeBase instanceof OrgKnowledgeBase) {
      return this.findOrgUserIds.execute(
        new FindAllUserIdsByOrgIdQuery(knowledgeBase.orgId),
      );
    }
    if (knowledgeBase instanceof PersonalKnowledgeBase) {
      return Promise.resolve([knowledgeBase.userId]);
    }
    return Promise.resolve([]);
  }

  private async addedBy(
    knowledgeBase: CollectiveKnowledgeBase,
    orgId: UUID,
  ): Promise<string> {
    if (knowledgeBase instanceof OrgKnowledgeBase) return 'Ihre Organisation';
    const teams = await this.findTeams.execute({
      teamIds: [knowledgeBase.teamId],
      orgId,
    });
    const team = teams.at(0);
    if (!team) throw new Error(`Team ${knowledgeBase.teamId} not found`);
    return `Das Team „${escapeMarkdown(team.name)}“`;
  }
}
