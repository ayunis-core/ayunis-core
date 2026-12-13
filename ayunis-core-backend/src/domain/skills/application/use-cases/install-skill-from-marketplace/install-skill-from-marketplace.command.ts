import type { SkillOwner } from 'src/domain/skills/application/models/skill-owner.model';

export class InstallSkillFromMarketplaceCommand {
  constructor(
    public readonly identifier: string,
    public readonly owner: SkillOwner = { type: 'personal' },
  ) {}
}
