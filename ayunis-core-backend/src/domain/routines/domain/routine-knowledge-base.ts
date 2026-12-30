import type { KnowledgeBase } from 'src/domain/knowledge-bases/domain/knowledge-base';
import { PersonalKnowledgeBase } from 'src/domain/knowledge-bases/domain/personal-knowledge-base.entity';

/** A routine uses only personal knowledge bases, never collective ones. */
export function isRoutineKnowledgeBase(
  knowledgeBase: KnowledgeBase,
): knowledgeBase is PersonalKnowledgeBase {
  return knowledgeBase instanceof PersonalKnowledgeBase;
}
