import type { UUID } from 'crypto';
import type { SkillOwner } from 'src/domain/skills/application/models/skill-owner.model';

export class CreateSkillWithUniqueNameCommand {
  public readonly name: string;
  public readonly shortDescription: string;
  public readonly instructions: string;
  public readonly marketplaceIdentifier: string | null;
  public readonly userId: UUID;
  public readonly owner: SkillOwner;
  public readonly isActive: boolean;
  /** Only personal skills are pinned on creation. */
  public readonly isPinned: boolean;

  constructor(params: {
    name: string;
    shortDescription: string;
    instructions: string;
    marketplaceIdentifier?: string | null;
    userId: UUID;
    owner?: SkillOwner;
    isActive?: boolean;
    isPinned?: boolean;
  }) {
    this.name = params.name;
    this.shortDescription = params.shortDescription;
    this.instructions = params.instructions;
    this.marketplaceIdentifier = params.marketplaceIdentifier ?? null;
    this.userId = params.userId;
    this.owner = params.owner ?? { type: 'personal' };
    this.isActive = params.isActive ?? true;
    this.isPinned = params.isPinned ?? false;
  }
}
