import { UnexpectedSkillError } from 'src/domain/skills/application/skills.errors';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { PersonalSkill } from 'src/domain/skills/domain/personal-skill.entity';
import type { Skill } from 'src/domain/skills/domain/skill';
import { nameCandidate } from 'src/domain/skills/domain/skill-name';
import { initialSkillState } from 'src/domain/skills/domain/skill-pinning';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { SkillRepository } from 'src/domain/skills/application/ports/skill.repository.port';
import { SkillAuthorizationService } from 'src/domain/skills/application/services/skill-authorization.service';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { findSkillByNameForOwner } from 'src/domain/skills/application/util/find-skill-by-name-for-owner.util';
import {
  activateCreatedSkill,
  buildSkillForOwner,
} from 'src/domain/skills/application/util/skill-for-owner.util';
import { CreateSkillWithUniqueNameCommand } from './create-skill-with-unique-name.command';

import { SkillNameResolutionError } from 'src/domain/skills/application/skills.errors';

const MAX_NAME_RESOLUTION_ATTEMPTS = 100;

@Injectable()
export class CreateSkillWithUniqueNameUseCase {
  private readonly logger = new Logger(CreateSkillWithUniqueNameUseCase.name);

  constructor(
    @Inject(SkillRepository)
    private readonly skillRepository: SkillRepository,
    private readonly authorization: SkillAuthorizationService,
    private readonly context: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSkillError)
  @Transactional()
  async execute(command: CreateSkillWithUniqueNameCommand): Promise<Skill> {
    this.logger.log(
      {
        name: command.name,
        userId: command.userId,
        ownerType: command.owner.type,
      },
      'Creating skill with unique name resolution',
    );

    const skill = await this.authorizedSkill(command);
    const created = await this.skillRepository.create(
      await this.withUniqueName(skill),
    );
    await this.applyState(created, command);

    this.logger.debug(
      {
        skillId: created.id,
        name: created.name,
        userId: command.userId,
        ownerType: command.owner.type,
        isActive: command.isActive,
        isPinned: command.isPinned,
      },
      'Skill created',
    );

    return created;
  }

  /**
   * Personal skills come from trusted paths: pre-installs, templates and
   * Marketplace installs, which take only the install right. Any other owner
   * takes the right to create skills for it.
   */
  private async authorizedSkill(
    command: CreateSkillWithUniqueNameCommand,
  ): Promise<Skill> {
    const params = {
      name: command.name,
      shortDescription: command.shortDescription,
      instructions: command.instructions,
      marketplaceIdentifier: command.marketplaceIdentifier,
    };
    if (command.owner.type === 'personal') {
      return new PersonalSkill({ ...params, userId: command.userId });
    }
    const { orgId } = getRequiredUserContext(this.context);
    const skill = buildSkillForOwner(command.owner, params, {
      userId: command.userId,
      orgId,
      isActive: command.isActive,
    });
    await this.authorization.requireCreate(skill);
    return skill;
  }

  private async applyState(
    skill: Skill,
    command: CreateSkillWithUniqueNameCommand,
  ): Promise<void> {
    if (!(skill instanceof PersonalSkill)) {
      if (command.isActive) {
        await activateCreatedSkill(this.skillRepository, skill, command.userId);
      }
      return;
    }

    const { isActive, isPinned } = initialSkillState(command);
    if (isActive) {
      await this.skillRepository.activateSkill(skill.id, command.userId);
    }
    if (isPinned) {
      await this.skillRepository.pinSkill(skill.id, command.userId);
    }
  }

  private async withUniqueName(skill: Skill): Promise<Skill> {
    for (let attempt = 1; attempt <= MAX_NAME_RESOLUTION_ATTEMPTS; attempt++) {
      const name = nameCandidate(skill.name, attempt);
      const holder = await findSkillByNameForOwner(
        this.skillRepository,
        skill,
        name,
      );
      if (!holder) {
        return name === skill.name ? skill : skill.withUpdates({ name });
      }
    }
    throw new SkillNameResolutionError(
      skill.name,
      MAX_NAME_RESOLUTION_ATTEMPTS,
    );
  }
}
