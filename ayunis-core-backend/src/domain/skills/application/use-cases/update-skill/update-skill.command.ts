import type { UUID } from 'crypto';

export class UpdateSkillCommand {
  public readonly skillId: UUID;
  public readonly name: string;
  public readonly shortDescription: string;
  public readonly instructions: string;
  /** Omitted keeps the skill's remote environment; `null` removes it. */
  public readonly requiredEnvironmentId?: UUID | null;

  constructor(params: {
    skillId: UUID;
    name: string;
    shortDescription: string;
    instructions: string;
    requiredEnvironmentId?: UUID | null;
  }) {
    this.skillId = params.skillId;
    this.name = params.name;
    this.shortDescription = params.shortDescription;
    this.instructions = params.instructions;
    this.requiredEnvironmentId = params.requiredEnvironmentId;
  }
}
