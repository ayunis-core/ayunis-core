export interface SkillPropertiesData {
  name: string;
  shortDescription: string;
  instructions: string;
  /** The remote environment the skill works with. */
  requiredEnvironmentId?: string | null;
}
