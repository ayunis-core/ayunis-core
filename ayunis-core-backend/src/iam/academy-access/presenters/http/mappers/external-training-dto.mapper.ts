import { Injectable } from '@nestjs/common';
import type { OrgMemberExternalTraining } from 'src/iam/academy-access/application/use-cases/get-org-member-external-training/get-org-member-external-training.use-case';
import type { ExternalTrainingImportResult } from 'src/iam/academy-access/application/use-cases/import-org-external-training/import-org-external-training.use-case';
import { ImportOrgExternalTrainingResponseDto } from 'src/iam/academy-access/presenters/http/dtos/org-external-training-import.dto';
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

  importResultsToDto(
    results: ExternalTrainingImportResult[],
  ): ImportOrgExternalTrainingResponseDto {
    const dto = new ImportOrgExternalTrainingResponseDto();
    dto.results = results;
    return dto;
  }
}
