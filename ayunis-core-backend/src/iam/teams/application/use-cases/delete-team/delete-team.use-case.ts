import { UnexpectedTeamError } from 'src/iam/teams/application/teams.errors';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { Injectable, Logger } from '@nestjs/common';
import { TeamsRepository } from 'src/iam/teams/application/ports/teams.repository.port';
import { DeleteTeamCommand } from './delete-team.command';
import { TeamNotFoundError } from 'src/iam/teams/application/teams.errors';
import { ContextService } from 'src/common/context/services/context.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { runDeferredCleanup } from 'src/common/events/run-deferred-cleanup';
import { TeamDeletionRequestedEvent } from 'src/iam/teams/application/events/team-deletion-requested.event';
import { getRequiredOrgId } from 'src/common/context/required-context';

@Injectable()
export class DeleteTeamUseCase {
  private readonly logger = new Logger(DeleteTeamUseCase.name);

  constructor(
    private readonly teamsRepository: TeamsRepository,
    private readonly contextService: ContextService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  @HandleUnexpectedErrors(UnexpectedTeamError)
  async execute(command: DeleteTeamCommand): Promise<void> {
    const orgId = getRequiredOrgId(this.contextService, command.orgId);

    this.logger.log({ teamId: command.teamId, orgId }, 'execute');

    const team = await this.teamsRepository.findById(command.teamId);
    if (!team) {
      this.logger.error({ teamId: command.teamId }, 'Team not found');
      throw new TeamNotFoundError(command.teamId);
    }

    if (team.orgId !== orgId) {
      this.logger.error(
        {
          teamId: command.teamId,
          teamOrgId: team.orgId,
          requestOrgId: orgId,
        },
        'Team does not belong to organization',
      );
      throw new TeamNotFoundError(command.teamId);
    }

    // Note: Threads that used shared agents from this team will show a
    // "conversation no longer accessible" disclaimer when the user tries
    // to continue the chat. The history is preserved.

    // Two-phase cleanup: team-owned resources go by FK cascade, but some of
    // their data does not. Listeners resolve it while the rows still exist.
    const event = new TeamDeletionRequestedEvent(team.id, team.orgId);
    await this.eventEmitter.emitAsync(
      TeamDeletionRequestedEvent.EVENT_NAME,
      event,
    );

    await this.teamsRepository.delete(command.teamId);
    await runDeferredCleanup(event.takeCleanupTasks(), this.logger);

    this.logger.debug({ teamId: command.teamId }, 'Team deleted successfully');
  }
}
