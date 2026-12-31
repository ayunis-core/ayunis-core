import { AbstractCollectiveKnowledgeBase } from 'src/domain/knowledge-bases/domain/collective-knowledge-base.entity';
import type {
  KnowledgeBase,
  NonWorkspaceKnowledgeBase,
} from 'src/domain/knowledge-bases/domain/knowledge-base';
import { OrgKnowledgeBase } from 'src/domain/knowledge-bases/domain/org-knowledge-base.entity';
import { PersonalKnowledgeBase } from 'src/domain/knowledge-bases/domain/personal-knowledge-base.entity';
import { TeamKnowledgeBase } from 'src/domain/knowledge-bases/domain/team-knowledge-base.entity';
import type { TransferableResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';

/**
 * The same knowledge base under its new owner, within its organization.
 * `isActive` becomes the global state of a team or org knowledge base; a
 * personal one has none, see `isActivatedForMover`.
 */
export function moveToOwner(
  knowledgeBase: NonWorkspaceKnowledgeBase,
  owner: TransferableResourceOwnerRef,
  isActive: boolean,
): NonWorkspaceKnowledgeBase {
  const params = {
    id: knowledgeBase.id,
    name: knowledgeBase.name,
    description: knowledgeBase.description,
    orgId: knowledgeBase.orgId,
    createdAt: knowledgeBase.createdAt,
    updatedAt: new Date(),
  };
  switch (owner.type) {
    case 'personal':
      return new PersonalKnowledgeBase({ ...params, userId: owner.userId });
    case 'team':
      return new TeamKnowledgeBase({
        ...params,
        teamId: owner.teamId,
        isActive,
      });
    case 'org':
      return new OrgKnowledgeBase({ ...params, isActive });
  }
}

/** A knowledge base that becomes personal hands its global state to the mover. */
export function isActivatedForMover(
  previous: KnowledgeBase,
  moved: KnowledgeBase,
): boolean {
  return (
    previous instanceof AbstractCollectiveKnowledgeBase &&
    previous.isActive &&
    !(moved instanceof AbstractCollectiveKnowledgeBase)
  );
}
