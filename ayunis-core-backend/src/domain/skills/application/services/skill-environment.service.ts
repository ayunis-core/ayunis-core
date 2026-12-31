import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { CanAudienceUseEnvironmentQuery } from 'src/domain/environments/application/use-cases/can-audience-use-environment/can-audience-use-environment.query';
import type { EnvironmentAudience } from 'src/domain/environments/application/use-cases/can-audience-use-environment/can-audience-use-environment.query';
import { CanAudienceUseEnvironmentUseCase } from 'src/domain/environments/application/use-cases/can-audience-use-environment/can-audience-use-environment.use-case';
import { GetEnvironmentAvailabilityQuery } from 'src/domain/environments/application/use-cases/get-environment-availability/get-environment-availability.query';
import { GetEnvironmentAvailabilityUseCase } from 'src/domain/environments/application/use-cases/get-environment-availability/get-environment-availability.use-case';
import type { TransferableResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import { SkillEnvironmentNotAccessibleError } from 'src/domain/skills/application/skills.errors';
import type { SkillEnvironmentRequirement } from 'src/domain/skills/application/util/skill-environment-note.util';
import type { Skill } from 'src/domain/skills/domain/skill';
import { requestableEnvironmentKey } from 'src/domain/tools/domain/tools/request-environment-tool.entity';
import type { Thread } from 'src/domain/threads/domain/thread.entity';

/**
 * The remote environment a skill works with: who may choose it, whether a
 * moved skill keeps it, and what activating the skill in a chat tells the
 * model about it.
 */
@Injectable()
export class SkillEnvironmentService {
  constructor(
    private readonly getEnvironmentAvailability: GetEnvironmentAvailabilityUseCase,
    private readonly canAudienceUseEnvironment: CanAudienceUseEnvironmentUseCase,
  ) {}

  /** Choosing an environment for a skill takes one the user may use now. */
  async requireChoosable(environmentId: UUID): Promise<void> {
    const availability = await this.getEnvironmentAvailability.execute(
      new GetEnvironmentAvailabilityQuery(environmentId),
    );
    if (
      availability.status === 'disabled' ||
      availability.status === 'not_accessible'
    ) {
      throw new SkillEnvironmentNotAccessibleError(environmentId);
    }
  }

  /** Whether every user of the owner a skill moves to may use its environment. */
  async isUsableByOwner(
    environmentId: UUID | null,
    owner: TransferableResourceOwnerRef,
  ): Promise<boolean> {
    if (!environmentId) return false;
    return this.canAudienceUseEnvironment.execute(
      new CanAudienceUseEnvironmentQuery(environmentId, audienceOf(owner)),
    );
  }

  /**
   * `null` when there is nothing to tell: the skill names no environment,
   * remote environments are off, or the chat already uses it.
   */
  async requirementOnActivation(
    skill: Skill,
    thread: Thread,
  ): Promise<SkillEnvironmentRequirement | null> {
    const environmentId = skill.requiredEnvironmentId;
    if (!environmentId) return null;
    const availability = await this.getEnvironmentAvailability.execute(
      new GetEnvironmentAvailabilityQuery(environmentId),
    );
    if (availability.status === 'disabled') return null;
    if (thread.environmentId === environmentId) return null;
    if (thread.environmentId) return { status: 'other_attached' };
    switch (availability.status) {
      case 'not_accessible':
        return { status: 'not_accessible' };
      case 'offline':
        return { status: 'offline', name: availability.environment.name };
      case 'online': {
        const { name, id } = availability.environment;
        return {
          status: 'requestable',
          key: requestableEnvironmentKey(name, id),
        };
      }
    }
  }
}

/** A moved personal skill belongs to the signed-in user who moved it. */
function audienceOf(owner: TransferableResourceOwnerRef): EnvironmentAudience {
  switch (owner.type) {
    case 'team':
      return { type: 'team', teamId: owner.teamId };
    case 'org':
      return { type: 'org' };
    case 'personal':
      return { type: 'user' };
  }
}
