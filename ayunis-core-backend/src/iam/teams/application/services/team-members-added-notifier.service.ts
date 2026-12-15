import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { ContextService } from 'src/common/context/services/context.service';
import { escapeMarkdown } from 'src/common/util/markdown.util';
import { NotifyUsersCommand } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.command';
import { NotifyUsersUseCase } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.use-case';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import { TeamsRepository } from 'src/iam/teams/application/ports/teams.repository.port';
import { TeamNotFoundError } from 'src/iam/teams/application/teams.errors';

/**
 * Tells users in their inbox that someone else added them to a team. Invites
 * and SSO assign teams without it.
 */
@Injectable()
export class TeamMembersAddedNotifier {
  private readonly logger = new Logger(TeamMembersAddedNotifier.name);

  constructor(
    private readonly teamsRepository: TeamsRepository,
    private readonly notifyUsersUseCase: NotifyUsersUseCase,
    private readonly contextService: ContextService,
  ) {}

  /**
   * Best effort: the members are already added and a retry would skip them,
   * so a notification that cannot be sent must not fail the request.
   */
  async notify(teamId: UUID, userIds: UUID[]): Promise<void> {
    const actorId = this.contextService.get('userId');
    const recipients = userIds.filter((userId) => userId !== actorId);
    if (recipients.length === 0) return;
    try {
      await this.send(teamId, recipients);
    } catch (error) {
      this.logger.error(
        { teamId, recipients: recipients.length, err: error as Error },
        'Could not notify the added team members',
      );
    }
  }

  private async send(teamId: UUID, userIds: UUID[]): Promise<void> {
    const team = await this.teamsRepository.findById(teamId);
    if (!team) throw new TeamNotFoundError(teamId);
    // German, like the other texts the backend writes to users. The name stays
    // out of the headline because team names may be longer than one.
    await this.notifyUsersUseCase.execute(
      new NotifyUsersCommand({
        userIds,
        orgId: team.orgId,
        subject: { kind: NotificationSubject.TEAM, teamId },
        headline: 'Sie wurden zu einem Team hinzugefügt',
        subheadline: team.name,
        body: `Sie wurden zum Team „${escapeMarkdown(team.name)}“ hinzugefügt.`,
      }),
    );
  }
}
