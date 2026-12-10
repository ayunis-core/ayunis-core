import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredOrgId } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedModelError } from 'src/domain/models/application/models.errors';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository';
import type { PermittedOcrModel } from 'src/domain/models/domain/permitted-model.entity';

/** The OCR model of the current org, `null` when it has none or its model is archived. */
@Injectable()
export class GetPermittedOcrModelUseCase {
  private readonly logger = new Logger(GetPermittedOcrModelUseCase.name);

  constructor(
    private readonly permittedModelsRepository: PermittedModelsRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedModelError)
  async execute(): Promise<PermittedOcrModel | null> {
    const orgId = getRequiredOrgId(this.contextService);
    const permit = await this.permittedModelsRepository.findOneOcr(orgId);
    this.logger.debug(
      { orgId, permittedModelId: permit?.id },
      'Resolved permitted OCR model',
    );
    return permit;
  }
}
