import { Injectable, Logger } from '@nestjs/common';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import { GetTeamPermittedModelsQuery } from './get-team-permitted-models.query';
import { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { ApplicationError } from 'src/common/errors/base.error';
import { UnexpectedModelError } from 'src/domain/models/application/models.errors';
import { TeamPermittedModelValidator } from 'src/domain/models/application/services/team-permitted-model-validator.service';

@Injectable()
export class GetTeamPermittedModelsUseCase {
  private readonly logger = new Logger(GetTeamPermittedModelsUseCase.name);

  constructor(
    private readonly permittedModelsRepository: PermittedModelsRepository,
    private readonly validator: TeamPermittedModelValidator,
  ) {}

  async execute(
    query: GetTeamPermittedModelsQuery,
  ): Promise<PermittedLanguageModel[]> {
    this.logger.log(
      {
        teamId: query.teamId,
        orgId: query.orgId,
      },
      'execute',
    );

    try {
      this.validator.validateAdminAccess(query.orgId);
      await this.validator.validateTeamInOrg(query.teamId, query.orgId);

      return await this.permittedModelsRepository.findManyLanguageByTeam(
        query.teamId,
        query.orgId,
      );
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }
      this.logger.error({ err: error }, 'Error listing team permitted models');
      throw new UnexpectedModelError(
        error instanceof Error ? error : new Error('Unknown error'),
      );
    }
  }
}
