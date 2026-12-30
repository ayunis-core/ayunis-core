import { Injectable, Logger } from '@nestjs/common';
import { SkillTemplateRepository } from 'src/domain/skill-templates/application/ports/skill-template.repository.port';
import { CreateSkillTemplateCommand } from './create-skill-template.command';
import { SkillTemplate } from 'src/domain/skill-templates/domain/skill-template.entity';
import { createSkillTemplate } from 'src/domain/skill-templates/domain/skill-template-distribution';
import {
  DuplicateSkillTemplateNameError,
  UnexpectedSkillTemplateError,
} from 'src/domain/skill-templates/application/skill-templates.errors';
import { InvalidSkillTemplateNameError } from 'src/domain/skill-templates/domain/skill-template.entity';
import { ApplicationError } from 'src/common/errors/base.error';

@Injectable()
export class CreateSkillTemplateUseCase {
  private readonly logger = new Logger(CreateSkillTemplateUseCase.name);

  constructor(
    private readonly skillTemplateRepository: SkillTemplateRepository,
  ) {}

  async execute(command: CreateSkillTemplateCommand): Promise<SkillTemplate> {
    this.logger.log({ name: command.name }, 'Creating skill template');
    try {
      const existing = await this.skillTemplateRepository.findByName(
        command.name,
      );
      if (existing) {
        throw new DuplicateSkillTemplateNameError(command.name);
      }

      return await this.skillTemplateRepository.create(
        createSkillTemplate(command),
      );
    } catch (error) {
      if (
        error instanceof ApplicationError ||
        error instanceof InvalidSkillTemplateNameError
      )
        throw error;
      this.logger.error(
        {
          err: error as Error,
        },
        'Error creating skill template',
      );
      throw new UnexpectedSkillTemplateError(error);
    }
  }
}
