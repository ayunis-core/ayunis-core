import { Injectable } from '@nestjs/common';
import type { SkillTemplate } from 'src/domain/skill-templates/domain/skill-template.entity';
import { PreCreatedCopySkillTemplate } from 'src/domain/skill-templates/domain/pre-created-copy-skill-template.entity';
import { SkillTemplateResponseDto } from 'src/domain/skill-templates/presenters/http/dtos/skill-template-response.dto';

@Injectable()
export class SkillTemplateResponseMapper {
  toDto(entity: SkillTemplate): SkillTemplateResponseDto {
    const dto = new SkillTemplateResponseDto();
    dto.id = entity.id;
    dto.name = entity.name;
    dto.shortDescription = entity.shortDescription;
    dto.instructions = entity.instructions;
    dto.distributionMode = entity.distributionMode;
    dto.isActive = entity.isActive;
    dto.createdAt = entity.createdAt;
    dto.updatedAt = entity.updatedAt;

    if (entity instanceof PreCreatedCopySkillTemplate) {
      dto.defaultActive = entity.defaultActive;
      dto.defaultPinned = entity.defaultPinned;
    } else {
      dto.defaultActive = null;
      dto.defaultPinned = null;
    }

    return dto;
  }

  toDtoArray(entities: SkillTemplate[]): SkillTemplateResponseDto[] {
    return entities.map((entity) => this.toDto(entity));
  }
}
