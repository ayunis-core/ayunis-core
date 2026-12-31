import { KnowledgeBasesConstants } from 'src/domain/knowledge-bases/domain/knowledge-bases.constants';
import { KnowledgeBaseSourceLimitExceededError } from 'src/domain/knowledge-bases/domain/knowledge-bases.errors';

export function remainingCapacity(documentCount: number): number {
  return Math.max(0, KnowledgeBasesConstants.MAX_SOURCES - documentCount);
}

export function assertCapacityFor(documentCount: number, added: number): void {
  if (documentCount + added > KnowledgeBasesConstants.MAX_SOURCES) {
    throw new KnowledgeBaseSourceLimitExceededError(
      KnowledgeBasesConstants.MAX_SOURCES,
    );
  }
}
