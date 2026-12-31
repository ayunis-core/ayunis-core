import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import type { KnowledgeBaseTransferOwner } from 'src/domain/knowledge-bases/application/models/knowledge-base-owner.model';
import { KnowledgeBaseRepository } from 'src/domain/knowledge-bases/application/ports/knowledge-base.repository.port';
import { AbstractCollectiveKnowledgeBase } from 'src/domain/knowledge-bases/domain/collective-knowledge-base.entity';
import type { NonWorkspaceKnowledgeBase } from 'src/domain/knowledge-bases/domain/knowledge-base';
import { isKnowledgeBaseActive } from 'src/domain/knowledge-bases/domain/knowledge-base-activation';
import { moveToOwner } from 'src/domain/knowledge-bases/domain/knowledge-base-owner-change';
import { toResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';

export interface KnowledgeBaseOwnerChangePlan {
  changed: boolean;
  target: NonWorkspaceKnowledgeBase;
}

/**
 * Plans moving a knowledge base to another owner. It keeps its id, content and
 * documents, and takes over the mover's activation when it becomes
 * collectively owned.
 */
@Injectable()
export class KnowledgeBaseOwnerChangeService {
  constructor(
    private readonly repository: KnowledgeBaseRepository,
    private readonly context: ContextService,
  ) {}

  async plan(
    knowledgeBase: NonWorkspaceKnowledgeBase,
    requestedOwner: KnowledgeBaseTransferOwner,
  ): Promise<KnowledgeBaseOwnerChangePlan> {
    const user = getRequiredUserContext(this.context);
    const owner = toResourceOwnerRef(requestedOwner, user);
    if (knowledgeBase.isOwnedBy(owner)) {
      return { changed: false, target: knowledgeBase };
    }
    const hasActivation = await this.hasActivation(knowledgeBase, user.userId);
    return {
      changed: true,
      target: moveToOwner(
        knowledgeBase,
        owner,
        isKnowledgeBaseActive(knowledgeBase, hasActivation),
      ),
    };
  }

  private async hasActivation(
    knowledgeBase: NonWorkspaceKnowledgeBase,
    userId: UUID,
  ): Promise<boolean> {
    if (knowledgeBase instanceof AbstractCollectiveKnowledgeBase) return false;
    return this.repository.isActive(knowledgeBase.id, userId);
  }
}
