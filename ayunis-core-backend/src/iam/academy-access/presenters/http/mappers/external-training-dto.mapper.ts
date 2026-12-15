import { Injectable } from '@nestjs/common';
import type { OrgMemberExternalTraining } from 'src/iam/academy-access/application/use-cases/get-org-member-external-training/get-org-member-external-training.use-case';
import { OrgMemberExternalTrainingResponseDto } from 'src/iam/academy-access/presenters/http/dtos/org-member-external-training.dto';

@Injectable()
export class ExternalTrainingDtoMapper {
  toDto(
    training: OrgMemberExternalTraining,
  ): OrgMemberExternalTrainingResponseDto {
    const dto = new OrgMemberExternalTrainingResponseDto();
    dto.completedOn = training.completedOn;
    dto.chapters = training.chapters;
    return dto;
  }
}
