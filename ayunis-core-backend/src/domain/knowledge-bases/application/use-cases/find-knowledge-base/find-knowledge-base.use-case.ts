import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { KnowledgeBaseContext } from 'src/domain/knowledge-bases/application/models/knowledge-base-context.model';
import {
  KnowledgeBaseNotFoundError,
  UnexpectedKnowledgeBaseError,
} from 'src/domain/knowledge-bases/application/knowledge-bases.errors';
import { KnowledgeBaseRepository } from 'src/domain/knowledge-bases/application/ports/knowledge-base.repository.port';
import { KnowledgeBaseAccessService } from 'src/domain/knowledge-bases/application/services/knowledge-base-access.service';
import type { KnowledgeBase } from 'src/domain/knowledge-bases/domain/knowledge-base';
import { isKnowledgeBaseActive } from 'src/domain/knowledge-bases/domain/knowledge-base-activation';
import { PersonalKnowledgeBase } from 'src/domain/knowledge-bases/domain/personal-knowledge-base.entity';
import { FindKnowledgeBaseQuery } from './find-knowledge-base.query';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { AbstractCollectiveKnowledgeBase } from 'src/domain/knowledge-bases/domain/collective-knowledge-base.entity';

@Injectable()
export class FindKnowledgeBaseUseCase {
  private readonly logger = new Logger(FindKnowledgeBaseUseCase.name);

  constructor(
    private readonly repository: KnowledgeBaseRepository,
    private readonly readAccess: KnowledgeBaseAccessService,
    private readonly context: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedKnowledgeBaseError)
  async execute(query: FindKnowledgeBaseQuery): Promise<KnowledgeBaseContext> {
    this.logger.log({ id: query.id }, 'Finding knowledge base');
    const knowledgeBase = await this.repository.findById(query.id);
    if (!knowledgeBase) throw new KnowledgeBaseNotFoundError(query.id);
    await this.readAccess.requireRead(knowledgeBase);
    const [hasActivation, counts] = await Promise.all([
      this.hasActivation(knowledgeBase),
      this.repository.countSourcesByKnowledgeBaseIds([knowledgeBase.id]),
    ]);
    return {
      knowledgeBase,
      isActive: isKnowledgeBaseActive(knowledgeBase, hasActivation),
      documentCount: counts.get(knowledgeBase.id) ?? 0,
    };
  }

  private async hasActivation(knowledgeBase: KnowledgeBase): Promise<boolean> {
    if (knowledgeBase instanceof AbstractCollectiveKnowledgeBase) return false;
    if (knowledgeBase instanceof PersonalKnowledgeBase) {
      const { userId } = getRequiredUserContext(this.context);
      return this.repository.isActive(knowledgeBase.id, userId);
    }
    const states = await this.repository.getWorkspaceStates(
      [knowledgeBase.id],
      knowledgeBase.workspaceId,
    );
    return states.get(knowledgeBase.id)?.isActive ?? false;
  }
}
