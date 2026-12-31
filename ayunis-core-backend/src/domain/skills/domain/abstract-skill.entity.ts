import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import {
  isSameResourceOwner,
  type ResourceOwnerRef,
} from 'src/domain/ownership/domain/resource-owner';
import { assertSourceCapacity } from './skill-source-capacity';
import {
  SkillKnowledgeBaseAlreadyAssignedError,
  SkillKnowledgeBaseNotAssignedError,
  SkillMcpIntegrationAlreadyAssignedError,
  SkillMcpIntegrationNotAssignedError,
  SkillSourceAlreadyAssignedError,
} from './skills.errors';

/**
 * Valid skill names: any printable characters (no control characters).
 * Must not be empty, must not start or end with whitespace, must not
 * contain consecutive spaces. Max length is enforced at the DTO layer.
 */
const CONSECUTIVE_SPACES = / {2}/;
const CONTROL_CHARS = /\p{Cc}/u;

export class InvalidSkillNameError extends Error {
  constructor(name: string) {
    super(
      `Invalid skill name "${name}". Names must not be empty, ` +
        `must not start or end with whitespace, must not contain consecutive spaces, ` +
        `and must not contain control characters.`,
    );
    this.name = 'InvalidSkillNameError';
  }
}

function validateSkillName(name: string): void {
  if (
    name.length === 0 ||
    name !== name.trim() ||
    CONSECUTIVE_SPACES.test(name) ||
    CONTROL_CHARS.test(name)
  ) {
    throw new InvalidSkillNameError(name);
  }
}

export interface SkillParams {
  id?: UUID;
  name: string;
  shortDescription: string;
  instructions: string;
  sourceIds?: UUID[];
  mcpIntegrationIds?: UUID[];
  knowledgeBaseIds?: UUID[];
  marketplaceIdentifier?: string | null;
  /** The remote environment the skill works with, if any. */
  requiredEnvironmentId?: UUID | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export abstract class AbstractSkill {
  public readonly id: UUID;
  public readonly name: string;
  public readonly shortDescription: string;
  public readonly instructions: string;
  public readonly sourceIds: UUID[];
  public readonly mcpIntegrationIds: UUID[];
  public readonly knowledgeBaseIds: UUID[];
  public readonly marketplaceIdentifier: string | null;
  public readonly requiredEnvironmentId: UUID | null;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  protected constructor(params: SkillParams) {
    this.id = params.id ?? randomUUID();
    validateSkillName(params.name);
    this.name = params.name;
    this.shortDescription = params.shortDescription;
    this.instructions = params.instructions;
    this.sourceIds = params.sourceIds ?? [];
    this.mcpIntegrationIds = params.mcpIntegrationIds ?? [];
    this.knowledgeBaseIds = params.knowledgeBaseIds ?? [];
    this.marketplaceIdentifier = params.marketplaceIdentifier ?? null;
    this.requiredEnvironmentId = params.requiredEnvironmentId ?? null;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  abstract get owner(): ResourceOwnerRef;

  isOwnedBy(owner: ResourceOwnerRef): boolean {
    return isSameResourceOwner(this.owner, owner);
  }

  /** Expects that the user may read the knowledge base. */
  canLinkKnowledgeBase(knowledgeBaseOwner: ResourceOwnerRef): boolean {
    return this.isOwnedBy(knowledgeBaseOwner);
  }

  abstract withUpdates(params: Partial<SkillParams>): AbstractSkill;

  withSource(sourceId: UUID): this {
    if (this.sourceIds.includes(sourceId)) {
      throw new SkillSourceAlreadyAssignedError(sourceId);
    }
    assertSourceCapacity(this.sourceIds);
    return this.withUpdates({
      sourceIds: [...this.sourceIds, sourceId],
    }) as this;
  }

  /** Expects that `canLinkKnowledgeBase` allowed the link. */
  withKnowledgeBase(knowledgeBaseId: UUID): this {
    if (this.knowledgeBaseIds.includes(knowledgeBaseId)) {
      throw new SkillKnowledgeBaseAlreadyAssignedError(knowledgeBaseId);
    }
    return this.withUpdates({
      knowledgeBaseIds: [...this.knowledgeBaseIds, knowledgeBaseId],
      updatedAt: new Date(),
    }) as this;
  }

  withoutKnowledgeBase(knowledgeBaseId: UUID): this {
    if (!this.knowledgeBaseIds.includes(knowledgeBaseId)) {
      throw new SkillKnowledgeBaseNotAssignedError(knowledgeBaseId);
    }
    return this.withUpdates({
      knowledgeBaseIds: this.knowledgeBaseIds.filter(
        (id) => id !== knowledgeBaseId,
      ),
      updatedAt: new Date(),
    }) as this;
  }

  withMcpIntegration(integrationId: UUID): this {
    if (this.mcpIntegrationIds.includes(integrationId)) {
      throw new SkillMcpIntegrationAlreadyAssignedError(integrationId);
    }
    return this.withUpdates({
      mcpIntegrationIds: [...this.mcpIntegrationIds, integrationId],
    }) as this;
  }

  withoutMcpIntegration(integrationId: UUID): this {
    if (!this.mcpIntegrationIds.includes(integrationId)) {
      throw new SkillMcpIntegrationNotAssignedError(integrationId);
    }
    return this.withUpdates({
      mcpIntegrationIds: this.mcpIntegrationIds.filter(
        (id) => id !== integrationId,
      ),
    }) as this;
  }
}
