import { PermittedModel } from 'src/domain/models/domain/permitted-model.entity';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import {
  PermittedModelNotFoundError,
  UnexpectedModelError,
} from 'src/domain/models/application/models.errors';
import { GetPermittedModelQuery } from './get-permitted-model.query';
import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { isSuperAdmin } from 'src/common/context/required-context';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';

@Injectable()
export class GetPermittedModelUseCase {
  private readonly logger = new Logger(GetPermittedModelUseCase.name);

  constructor(
    private readonly permittedModelsRepository: PermittedModelsRepository,
    private readonly contextService: ContextService,
  ) {}

  async execute(query: GetPermittedModelQuery): Promise<PermittedModel> {
    try {
      const metadata = {
        orgId: query.orgId,
        permittedModelId: query.permittedModelId,
      };
      this.logger.log(metadata, 'execute');
      this.logger.debug(metadata, 'GetPermittedModelByIdQuery');
      const orgId = this.contextService.get('orgId');
      const model = await this.permittedModelsRepository.findOne({
        id: query.permittedModelId,
      });
      const isFromOrg = orgId === model?.orgId;
      if (!isFromOrg && !isSuperAdmin(this.contextService)) {
        throw new UnauthorizedAccessError();
      }
      if (!model) {
        this.logger.error(metadata, 'Permitted model not found');
        throw new PermittedModelNotFoundError(query.permittedModelId);
      }
      return model;
    } catch (error) {
      if (error instanceof PermittedModelNotFoundError) {
        throw error;
      }
      this.logger.error(
        {
          err: error instanceof Error ? error : new Error('Unknown error'),
        },
        'Error getting permitted model',
      );
      throw new UnexpectedModelError(
        error instanceof Error ? error : new Error('Unknown error'),
        {
          query,
        },
      );
    }
  }
}
