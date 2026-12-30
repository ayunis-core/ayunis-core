import { Injectable, Logger } from '@nestjs/common';
import { SkillTemplateRepository } from 'src/domain/skill-templates/application/ports/skill-template.repository.port';
import { UpdateSkillTemplateCommand } from './update-skill-template.command';
import { SkillTemplate } from 'src/domain/skill-templates/domain/skill-template.entity';
import { updateSkillTemplate } from 'src/domain/skill-templates/domain/skill-template-distribution';
import {
  DuplicateSkillTemplateNameError,
  SkillTemplateNotFoundError,
  UnexpectedSkillTemplateError,
} from 'src/domain/skill-templates/application/skill-templates.errors';
import { InvalidSkillTemplateNameError } from 'src/domain/skill-templates/domain/skill-template.entity';
import { ApplicationError } from 'src/common/errors/base.error';

@Injectable()
export class UpdateSkillTemplateUseCase {
  private readonly logger = new Logger(UpdateSkillTemplateUseCase.name);

  constructor(
    private readonly skillTemplateRepository: SkillTemplateRepository,
  ) {}

  async execute(command: UpdateSkillTemplateCommand): Promise<SkillTemplate> {
    this.logger.log(
      { skillTemplateId: command.skillTemplateId },
      'Updating skill template',
    );
    try {
      const existing = await this.findExisting(command);
      await this.assertNameAvailable(command, existing);
      return await this.skillTemplateRepository.update(
        updateSkillTemplate(existing, command, new Date()),
      );
    } catch (error) {
      if (
        error instanceof ApplicationError ||
        error instanceof InvalidSkillTemplateNameError
      ) {
        throw error;
      }
      this.logger.error(
        { err: error as Error },
        'Error updating skill template',
      );
      throw new UnexpectedSkillTemplateError(error);
    }
  }

  private async findExisting(
    command: UpdateSkillTemplateCommand,
  ): Promise<SkillTemplate> {
    const existing = await this.skillTemplateRepository.findOne(
      command.skillTemplateId,
    );
    if (!existing) {
      throw new SkillTemplateNotFoundError(command.skillTemplateId);
    }
    return existing;
  }

  private async assertNameAvailable(
    command: UpdateSkillTemplateCommand,
    existing: SkillTemplate,
  ): Promise<void> {
    const name = command.name ?? existing.name;
    if (name === existing.name) return;
    const duplicate = await this.skillTemplateRepository.findByName(name);
    if (duplicate) {
      throw new DuplicateSkillTemplateNameError(name);
    }
  }
}
