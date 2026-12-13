import type { UUID } from 'crypto';
import type { SkillOwner } from 'src/domain/skills/application/models/skill-owner.model';
import type { SkillRepository } from 'src/domain/skills/application/ports/skill.repository.port';
import type { SkillParams } from 'src/domain/skills/domain/abstract-skill.entity';
import { OrgSkill } from 'src/domain/skills/domain/org-skill.entity';
import { PersonalSkill } from 'src/domain/skills/domain/personal-skill.entity';
import type { Skill } from 'src/domain/skills/domain/skill';
import { TeamSkill } from 'src/domain/skills/domain/team-skill.entity';
import { WorkspaceSkill } from 'src/domain/skills/domain/workspace-skill.entity';

export interface SkillCreator {
  userId: UUID;
  orgId: UUID;
  /** Team and org skills carry it globally; the others get an activation row. */
  isActive: boolean;
}

export function buildSkillForOwner(
  owner: SkillOwner,
  params: SkillParams,
  creator: SkillCreator,
): Skill {
  const { isActive } = creator;
  switch (owner.type) {
    case 'workspace':
      return new WorkspaceSkill({ ...params, workspaceId: owner.workspaceId });
    case 'team':
      return new TeamSkill({ ...params, teamId: owner.teamId, isActive });
    case 'org':
      return new OrgSkill({ ...params, orgId: creator.orgId, isActive });
    case 'personal':
      return new PersonalSkill({ ...params, userId: creator.userId });
  }
}

/** Team and org skills are already active through their global state. */
export async function activateCreatedSkill(
  repository: SkillRepository,
  skill: Skill,
  userId: UUID,
): Promise<void> {
  if (skill instanceof WorkspaceSkill) {
    await repository.activateWorkspaceSkill(skill.id, skill.workspaceId);
  } else if (skill instanceof PersonalSkill) {
    await repository.activateSkill(skill.id, userId);
  }
}
