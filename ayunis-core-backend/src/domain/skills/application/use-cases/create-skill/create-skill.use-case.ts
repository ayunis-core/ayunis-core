import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SkillRepository } from 'src/domain/skills/application/ports/skill.repository.port';
import { SkillAuthorizationService } from 'src/domain/skills/application/services/skill-authorization.service';
import { SkillMadeAvailableNotifier } from 'src/domain/skills/application/services/skill-made-available-notifier.service';
import {
  SkillInvalidInputError,
  UnexpectedSkillError,
} from 'src/domain/skills/application/skills.errors';
import { assertNameAvailable } from 'src/domain/skills/domain/skill-name';
import { InvalidSkillNameError } from 'src/domain/skills/domain/abstract-skill.entity';
import type { Skill } from 'src/domain/skills/domain/skill';
import { findSkillByNameForOwner } from 'src/domain/skills/application/util/find-skill-by-name-for-owner.util';
import {
  activateCreatedSkill,
  buildSkillForOwner,
  type SkillCreator,
} from 'src/domain/skills/application/util/skill-for-owner.util';
import { CreateSkillCommand } from './create-skill.command';
import { getRequiredUserContext } from 'src/common/context/required-context';

@Injectable()
export class CreateSkillUseCase {
  private readonly logger = new Logger(CreateSkillUseCase.name);

  constructor(
    private readonly repository: SkillRepository,
    private readonly authorization: SkillAuthorizationService,
    private readonly context: ContextService,
    private readonly availableNotifier: SkillMadeAvailableNotifier,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSkillError)
  async execute(command: CreateSkillCommand): Promise<Skill> {
    this.logger.log(
      { name: command.name, ownerType: command.owner.type },
      'Creating skill',
    );
    const created = await this.persist(command);
    await this.availableNotifier.notify(created);
    return created;
  }

  // Notifications are sent after the commit: a failed insert would abort the
  // transaction and take the skill with it.
  @Transactional()
  private async persist(command: CreateSkillCommand): Promise<Skill> {
    const { userId, orgId } = getRequiredUserContext(this.context);
    const isActive = command.isActive ?? true;
    const skill = this.createEntity(command, { userId, orgId, isActive });
    await this.authorization.requireCreate(skill);
    await this.assertUniqueName(skill);
    const created = await this.repository.create(skill);
    if (isActive) await activateCreatedSkill(this.repository, created, userId);
    return created;
  }

  private createEntity(
    command: CreateSkillCommand,
    creator: SkillCreator,
  ): Skill {
    const params = {
      name: command.name,
      shortDescription: command.shortDescription,
      instructions: command.instructions,
      mcpIntegrationIds: command.mcpIntegrationIds,
    };
    try {
      return buildSkillForOwner(command.owner, params, creator);
    } catch (error) {
      if (error instanceof InvalidSkillNameError) {
        throw new SkillInvalidInputError(error.message);
      }
      throw error;
    }
  }

  private async assertUniqueName(skill: Skill): Promise<void> {
    const holder = await findSkillByNameForOwner(
      this.repository,
      skill,
      skill.name,
    );
    assertNameAvailable(skill.name, skill.id, holder);
  }
}
