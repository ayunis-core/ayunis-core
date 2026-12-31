import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { FindKnowledgeBasesByIdsUseCase } from 'src/domain/knowledge-bases/application/use-cases/find-knowledge-bases-by-ids/find-knowledge-bases-by-ids.use-case';
import { toResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import type { SkillTransferOwner } from 'src/domain/skills/application/models/skill-owner.model';
import { SkillRepository } from 'src/domain/skills/application/ports/skill.repository.port';
import { SkillEnvironmentService } from 'src/domain/skills/application/services/skill-environment.service';
import {
  AbstractCollectiveSkill,
  type CollectiveSkillState,
} from 'src/domain/skills/domain/collective-skill.entity';
import type { TransferableSkill } from 'src/domain/skills/domain/skill';
import {
  planOwnerChange,
  type SkillOwnerChange,
} from 'src/domain/skills/domain/skill-owner-change';

export interface SkillOwnerChangePlan extends SkillOwnerChange {
  changed: boolean;
}

/** Loads what `planOwnerChange` needs to move a skill to another owner. */
@Injectable()
export class SkillOwnerChangeService {
  constructor(
    private readonly repository: SkillRepository,
    private readonly findKnowledgeBases: FindKnowledgeBasesByIdsUseCase,
    private readonly skillEnvironment: SkillEnvironmentService,
    private readonly context: ContextService,
  ) {}

  async plan(
    skill: TransferableSkill,
    requestedOwner: SkillTransferOwner,
  ): Promise<SkillOwnerChangePlan> {
    const user = getRequiredUserContext(this.context);
    const owner = toResourceOwnerRef(requestedOwner, user);
    if (skill.isOwnedBy(owner)) {
      return { changed: false, target: skill, unlinkedKnowledgeBaseIds: [] };
    }
    const state = await this.stateFor(skill, user.userId);
    const knowledgeBases = await this.findKnowledgeBases.execute({
      knowledgeBaseIds: skill.knowledgeBaseIds,
    });
    const isEnvironmentUsable = await this.skillEnvironment.isUsableByOwner(
      skill.requiredEnvironmentId,
      owner,
    );
    return {
      changed: true,
      ...planOwnerChange(skill, owner, {
        state,
        knowledgeBases,
        isEnvironmentUsable,
      }),
    };
  }

  private async stateFor(
    skill: TransferableSkill,
    userId: UUID,
  ): Promise<CollectiveSkillState> {
    if (skill instanceof AbstractCollectiveSkill) {
      return { isActive: skill.isActive, isPinned: skill.isPinned };
    }
    const [isActive, isPinned] = await Promise.all([
      this.repository.isSkillActive(skill.id, userId),
      this.repository.isSkillPinned(skill.id, userId),
    ]);
    return { isActive, isPinned };
  }
}
