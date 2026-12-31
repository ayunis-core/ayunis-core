import { AbstractCollectiveKnowledgeBase } from 'src/domain/knowledge-bases/domain/collective-knowledge-base.entity';
import type { KnowledgeBase } from 'src/domain/knowledge-bases/domain/knowledge-base';

/**
 * Team and org knowledge bases carry their state themselves. Personal and
 * workspace ones are active when the user or the workspace has an activation.
 */
export function isKnowledgeBaseActive(
  knowledgeBase: KnowledgeBase,
  hasActivation: boolean,
): boolean {
  return knowledgeBase instanceof AbstractCollectiveKnowledgeBase
    ? knowledgeBase.isActive
    : hasActivation;
}
