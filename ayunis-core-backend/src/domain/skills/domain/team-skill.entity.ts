import type { UUID } from 'crypto';
import type { ResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import {
  AbstractCollectiveSkill,
  type CollectiveSkillParams,
} from './collective-skill.entity';

export class TeamSkill extends AbstractCollectiveSkill {
  readonly teamId: UUID;

  constructor(params: CollectiveSkillParams & { teamId: UUID }) {
    super(params);
    this.teamId = params.teamId;
  }

  get owner(): ResourceOwnerRef {
    return { type: 'team', teamId: this.teamId };
  }

  withUpdates(params: Partial<CollectiveSkillParams>): TeamSkill {
    return new TeamSkill({ ...this, ...params, teamId: this.teamId });
  }
}
