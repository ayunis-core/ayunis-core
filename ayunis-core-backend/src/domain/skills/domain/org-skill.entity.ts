import type { UUID } from 'crypto';
import type { ResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import {
  AbstractCollectiveSkill,
  type CollectiveSkillParams,
} from './collective-skill.entity';

export class OrgSkill extends AbstractCollectiveSkill {
  readonly orgId: UUID;

  constructor(params: CollectiveSkillParams & { orgId: UUID }) {
    super(params);
    this.orgId = params.orgId;
  }

  get owner(): ResourceOwnerRef {
    return { type: 'org', orgId: this.orgId };
  }

  withUpdates(params: Partial<CollectiveSkillParams>): OrgSkill {
    return new OrgSkill({ ...this, ...params, orgId: this.orgId });
  }
}
