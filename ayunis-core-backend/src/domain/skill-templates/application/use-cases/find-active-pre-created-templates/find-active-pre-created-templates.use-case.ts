import { Injectable, Logger } from '@nestjs/common';
import { SkillTemplateRepository } from 'src/domain/skill-templates/application/ports/skill-template.repository.port';
import { PreCreatedCopySkillTemplate } from 'src/domain/skill-templates/domain/pre-created-copy-skill-template.entity';
import { DistributionMode } from 'src/domain/skill-templates/domain/distribution-mode.enum';
import { FindActivePreCreatedTemplatesQuery } from './find-active-pre-created-templates.query';
import { UnexpectedSkillTemplateError } from 'src/domain/skill-templates/application/skill-templates.errors';
import { ApplicationError } from 'src/common/errors/base.error';

@Injectable()
export class FindActivePreCreatedTemplatesUseCase {
  private readonly logger = new Logger(
    FindActivePreCreatedTemplatesUseCase.name,
  );

  constructor(
    private readonly skillTemplateRepository: SkillTemplateRepository,
  ) {}

  async execute(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _query: FindActivePreCreatedTemplatesQuery,
  ): Promise<PreCreatedCopySkillTemplate[]> {
    this.logger.log('Finding active pre-created copy templates');
    try {
      return await this.skillTemplateRepository.findActiveByMode<PreCreatedCopySkillTemplate>(
        DistributionMode.PRE_CREATED_COPY,
      );
    } catch (error) {
      if (error instanceof ApplicationError) throw error;
      this.logger.error(
        {
          err: error as Error,
        },
        'Error finding active pre-created templates',
      );
      throw new UnexpectedSkillTemplateError(error);
    }
  }
}
