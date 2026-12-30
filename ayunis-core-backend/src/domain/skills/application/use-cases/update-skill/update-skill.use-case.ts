import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SkillRepository } from 'src/domain/skills/application/ports/skill.repository.port';
import { SkillAuthorizationService } from 'src/domain/skills/application/services/skill-authorization.service';
import {
  DuplicateSkillNameError,
  SkillInvalidInputError,
  SkillNotFoundError,
  UnexpectedSkillError,
} from 'src/domain/skills/application/skills.errors';
import { InvalidSkillNameError } from 'src/domain/skills/domain/abstract-skill.entity';
import type { Skill } from 'src/domain/skills/domain/skill';
import { findSkillByNameForOwner } from 'src/domain/skills/application/util/find-skill-by-name-for-owner.util';
import { SkillEnvironmentService } from 'src/domain/skills/application/services/skill-environment.service';
import type { UUID } from 'crypto';
import { UpdateSkillCommand } from './update-skill.command';

@Injectable()
export class UpdateSkillUseCase {
  private readonly logger = new Logger(UpdateSkillUseCase.name);

  constructor(
    private readonly repository: SkillRepository,
    private readonly authorization: SkillAuthorizationService,
    private readonly skillEnvironment: SkillEnvironmentService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSkillError)
  @Transactional()
  async execute(command: UpdateSkillCommand): Promise<Skill> {
    this.logger.log({ skillId: command.skillId }, 'Updating skill');
    const existing = await this.repository.findById(command.skillId);
    if (!existing) throw new SkillNotFoundError(command.skillId);
    await this.authorization.requireWrite(existing);
    await this.assertUniqueName(existing, command.name);
    const requiredEnvironmentId = await this.chosenEnvironment(
      existing,
      command.requiredEnvironmentId,
    );
    try {
      const updated = existing.withUpdates({
        name: command.name,
        shortDescription: command.shortDescription,
        instructions: command.instructions,
        requiredEnvironmentId,
        updatedAt: new Date(),
      });
      return this.repository.update(updated, existing);
    } catch (error) {
      if (error instanceof InvalidSkillNameError) {
        throw new SkillInvalidInputError(error.message);
      }
      throw error;
    }
  }

  /**
   * Only a newly chosen environment is checked, so a user who may not use the
   * one a colleague chose can still edit the rest of the skill.
   */
  private async chosenEnvironment(
    skill: Skill,
    requested: UUID | null | undefined,
  ): Promise<UUID | null> {
    if (requested === undefined) return skill.requiredEnvironmentId;
    if (requested !== null && requested !== skill.requiredEnvironmentId) {
      await this.skillEnvironment.requireChoosable(requested);
    }
    return requested;
  }

  private async assertUniqueName(skill: Skill, name: string): Promise<void> {
    if (name === skill.name) return;
    const duplicate = await findSkillByNameForOwner(
      this.repository,
      skill,
      name,
    );
    if (duplicate && duplicate.id !== skill.id) {
      throw new DuplicateSkillNameError(name);
    }
  }
}
