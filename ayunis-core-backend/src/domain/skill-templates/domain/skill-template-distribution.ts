import { AlwaysOnSkillTemplate } from './always-on-skill-template.entity';
import { DistributionMode } from './distribution-mode.enum';
import { PreCreatedCopySkillTemplate } from './pre-created-copy-skill-template.entity';
import type { SkillTemplate } from './skill-template.entity';

type SkillTemplateParams = ConstructorParameters<
  typeof PreCreatedCopySkillTemplate
>[0] & { distributionMode: DistributionMode };

export type SkillTemplateChanges = Partial<
  Omit<SkillTemplateParams, 'id' | 'createdAt' | 'updatedAt'>
>;

/** Only pre-created copies have `defaultActive` and `defaultPinned`; always-on templates drop them. */
export function createSkillTemplate(
  params: SkillTemplateParams,
): SkillTemplate {
  const { distributionMode, defaultActive, defaultPinned, ...shared } = params;
  return distributionMode === DistributionMode.ALWAYS_ON
    ? new AlwaysOnSkillTemplate(shared)
    : new PreCreatedCopySkillTemplate({
        ...shared,
        defaultActive,
        defaultPinned,
      });
}

/** Omitted values stay as they are, also when the distribution mode changes. */
export function updateSkillTemplate(
  existing: SkillTemplate,
  changes: SkillTemplateChanges,
  now: Date,
): SkillTemplate {
  return createSkillTemplate({
    id: existing.id,
    name: changes.name ?? existing.name,
    shortDescription: changes.shortDescription ?? existing.shortDescription,
    instructions: changes.instructions ?? existing.instructions,
    distributionMode: changes.distributionMode ?? existing.distributionMode,
    isActive: changes.isActive ?? existing.isActive,
    ...copyDefaultsAfterUpdate(existing, changes),
    createdAt: existing.createdAt,
    updatedAt: now,
  });
}

/** An always-on template has no defaults to keep, so omitted ones start off. */
function copyDefaultsAfterUpdate(
  existing: SkillTemplate,
  changes: SkillTemplateChanges,
): Pick<SkillTemplateParams, 'defaultActive' | 'defaultPinned'> {
  const stored =
    existing instanceof PreCreatedCopySkillTemplate ? existing : undefined;
  return {
    defaultActive: changes.defaultActive ?? stored?.defaultActive,
    defaultPinned: changes.defaultPinned ?? stored?.defaultPinned,
  };
}
