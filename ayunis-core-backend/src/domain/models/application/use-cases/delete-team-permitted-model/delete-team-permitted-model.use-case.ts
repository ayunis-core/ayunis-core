import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import { DeleteTeamPermittedModelCommand } from './delete-team-permitted-model.command';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedModelError } from 'src/domain/models/application/models.errors';
import { TeamPermittedModelValidator } from 'src/domain/models/application/services/team-permitted-model-validator.service';
import { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { assertRemovableFromOverrideTeam } from 'src/domain/models/domain/permitted-model-rules';
import { DeleteUserDefaultModelsByModelIdUseCase } from 'src/domain/models/application/use-cases/delete-user-default-models-by-model-id/delete-user-default-models-by-model-id.use-case';
import { DeleteUserDefaultModelsByModelIdCommand } from 'src/domain/models/application/use-cases/delete-user-default-models-by-model-id/delete-user-default-models-by-model-id.command';
import { PermittedLanguageModelDeletingEvent } from 'src/domain/models/application/events/permitted-language-model-deleting.event';
import { Transactional } from '@nestjs-cls/transactional';

@Injectable()
export class DeleteTeamPermittedModelUseCase {
  private readonly logger = new Logger(DeleteTeamPermittedModelUseCase.name);

  constructor(
    private readonly permittedModelsRepository: PermittedModelsRepository,
    private readonly validator: TeamPermittedModelValidator,
    private readonly deleteUserDefaultModelsByModelIdUseCase: DeleteUserDefaultModelsByModelIdUseCase,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  @Transactional()
  @HandleUnexpectedErrors(UnexpectedModelError)
  async execute(command: DeleteTeamPermittedModelCommand): Promise<void> {
    this.logger.log(
      {
        permittedModelId: command.permittedModelId,
        orgId: command.orgId,
        teamId: command.teamId,
      },
      'execute',
    );

    this.validator.validateAdminAccess(command.orgId);
    const team = await this.validator.validateTeamInOrg(
      command.teamId,
      command.orgId,
    );
    const model = await this.validator.validateModelBelongsToTeam(
      command.permittedModelId,
      command.teamId,
      command.orgId,
    );

    if (model instanceof PermittedLanguageModel) {
      if (team.modelOverrideEnabled) {
        assertRemovableFromOverrideTeam(
          team.id,
          model,
          await this.permittedModelsRepository.findManyLanguageByTeam(
            team.id,
            team.orgId,
          ),
        );
      }
      await this.moveUsagesToUserDefault(command, model);
    }

    await this.permittedModelsRepository.delete({
      id: command.permittedModelId,
      orgId: command.orgId,
    });
  }

  // Threads would otherwise end up with model = NULL (onDelete: SET NULL) and
  // could no longer be continued. User defaults go first so the replacement
  // falls back to the team, org, or first available model.
  private async moveUsagesToUserDefault(
    command: DeleteTeamPermittedModelCommand,
    model: PermittedLanguageModel,
  ): Promise<void> {
    await this.deleteUserDefaultModelsByModelIdUseCase.execute(
      new DeleteUserDefaultModelsByModelIdCommand(model.id),
    );
    await this.eventEmitter.emitAsync(
      PermittedLanguageModelDeletingEvent.EVENT_NAME,
      new PermittedLanguageModelDeletingEvent(command.orgId, model.id),
    );
  }
}
