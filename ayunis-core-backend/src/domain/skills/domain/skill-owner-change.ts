import type { UUID } from 'crypto';
import {
  isSameResourceOwner,
  type ResourceOwnerRef,
  type TransferableResourceOwnerRef,
} from 'src/domain/ownership/domain/resource-owner';
import type { SkillParams } from './abstract-skill.entity';
import type { CollectiveSkillState } from './collective-skill.entity';
import { OrgSkill } from './org-skill.entity';
import { PersonalSkill } from './personal-skill.entity';
import type { TransferableSkill } from './skill';
import { TeamSkill } from './team-skill.entity';

export interface SkillOwnerChangeFacts {
  /** The state that applied to the mover before the move. */
  state: CollectiveSkillState;
  /** The linked knowledge bases that still exist. */
  knowledgeBases: { id: UUID; owner: ResourceOwnerRef }[];
  /** Whether every user of the new owner may use the skill's environment. */
  isEnvironmentUsable: boolean;
}

export interface SkillOwnerChange {
  target: TransferableSkill;
  /** Knowledge bases whose link is dropped because their owner differs. */
  unlinkedKnowledgeBaseIds: UUID[];
}

/**
 * A moved skill keeps its id, content, sources and integrations. It takes over
 * the mover's state when it becomes collectively owned, and keeps only
 * knowledge bases of the new owner and an environment all its users may use.
 */
export function planOwnerChange(
  skill: TransferableSkill,
  owner: TransferableResourceOwnerRef,
  facts: SkillOwnerChangeFacts,
): SkillOwnerChange {
  const keptIds = new Set(
    facts.knowledgeBases
      .filter((knowledgeBase) =>
        isSameResourceOwner(owner, knowledgeBase.owner),
      )
      .map(({ id }) => id),
  );
  const params: SkillParams = {
    id: skill.id,
    name: skill.name,
    shortDescription: skill.shortDescription,
    instructions: skill.instructions,
    sourceIds: skill.sourceIds,
    mcpIntegrationIds: skill.mcpIntegrationIds,
    knowledgeBaseIds: skill.knowledgeBaseIds.filter((id) => keptIds.has(id)),
    marketplaceIdentifier: skill.marketplaceIdentifier,
    requiredEnvironmentId: facts.isEnvironmentUsable
      ? skill.requiredEnvironmentId
      : null,
    createdAt: skill.createdAt,
    updatedAt: new Date(),
  };
  return {
    target: createForOwner(owner, params, facts.state),
    unlinkedKnowledgeBaseIds: skill.knowledgeBaseIds.filter(
      (id) => !keptIds.has(id),
    ),
  };
}

function createForOwner(
  owner: TransferableResourceOwnerRef,
  params: SkillParams,
  state: CollectiveSkillState,
): TransferableSkill {
  switch (owner.type) {
    case 'personal':
      return new PersonalSkill({ ...params, userId: owner.userId });
    case 'team':
      return new TeamSkill({ ...params, ...state, teamId: owner.teamId });
    case 'org':
      return new OrgSkill({ ...params, ...state, orgId: owner.orgId });
  }
}
