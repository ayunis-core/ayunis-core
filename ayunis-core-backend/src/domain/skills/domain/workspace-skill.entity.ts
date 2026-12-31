import type { UUID } from 'crypto';
import type { ResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import { AbstractSkill, type SkillParams } from './abstract-skill.entity';

export class WorkspaceSkill extends AbstractSkill {
  readonly workspaceId: UUID;

  constructor(params: SkillParams & { workspaceId: UUID }) {
    super(params);
    this.workspaceId = params.workspaceId;
  }

  get owner(): ResourceOwnerRef {
    return { type: 'workspace', workspaceId: this.workspaceId };
  }

  withUpdates(params: Partial<SkillParams>): WorkspaceSkill {
    return new WorkspaceSkill({
      ...this,
      ...params,
      workspaceId: this.workspaceId,
    });
  }
}
