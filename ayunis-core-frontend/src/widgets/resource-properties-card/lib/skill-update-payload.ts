import type { SkillPropertiesData } from '@/widgets/resource-properties-card/model/types';

/**
 * The environment goes along only when the user changed it; otherwise the
 * backend keeps what it has. While remote environments are off the field is
 * hidden, and an unchanged value may be stale: an owner change can remove
 * the environment on the server while the editor is open.
 */
export function skillUpdatePayload(
  data: SkillPropertiesData,
  environmentChanged: boolean,
): SkillPropertiesData {
  if (environmentChanged) return data;
  return {
    name: data.name,
    shortDescription: data.shortDescription,
    instructions: data.instructions,
  };
}
