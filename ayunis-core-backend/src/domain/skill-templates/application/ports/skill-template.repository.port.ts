import type { UUID } from 'crypto';
import type { SkillTemplate } from 'src/domain/skill-templates/domain/skill-template.entity';
import type { DistributionMode } from 'src/domain/skill-templates/domain/distribution-mode.enum';

export abstract class SkillTemplateRepository {
  abstract create(skillTemplate: SkillTemplate): Promise<SkillTemplate>;
  abstract update(skillTemplate: SkillTemplate): Promise<SkillTemplate>;
  abstract delete(id: UUID): Promise<void>;
  abstract findOne(id: UUID): Promise<SkillTemplate | null>;
  abstract findAll(): Promise<SkillTemplate[]>;
  abstract findByName(name: string): Promise<SkillTemplate | null>;
  abstract findActiveByMode<T extends SkillTemplate = SkillTemplate>(
    mode: DistributionMode,
  ): Promise<T[]>;
}
