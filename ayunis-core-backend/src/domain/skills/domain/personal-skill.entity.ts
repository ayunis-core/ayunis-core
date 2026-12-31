import type { UUID } from 'crypto';
import type { ResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import { AbstractSkill, type SkillParams } from './abstract-skill.entity';

export class PersonalSkill extends AbstractSkill {
  readonly userId: UUID;

  constructor(params: SkillParams & { userId: UUID }) {
    super(params);
    this.userId = params.userId;
  }

  get owner(): ResourceOwnerRef {
    return { type: 'personal', userId: this.userId };
  }

  /** Also personal knowledge bases other users shared with the owner. */
  override canLinkKnowledgeBase(knowledgeBaseOwner: ResourceOwnerRef): boolean {
    return knowledgeBaseOwner.type === 'personal';
  }

  withUpdates(params: Partial<SkillParams>): PersonalSkill {
    return new PersonalSkill({ ...this, ...params, userId: this.userId });
  }
}
