import { Injectable } from '@nestjs/common';
import type { TrialStanding } from 'src/iam/trials/application/models/trial-standing.model';
import { SuperAdminTrialResponseDto } from 'src/iam/trials/presenters/http/dtos/super-admin-trial-response.dto';

@Injectable()
export class SuperAdminTrialResponseDtoMapper {
  toDto(standing: TrialStanding): SuperAdminTrialResponseDto {
    const { trial } = standing;
    return {
      id: trial.id,
      orgId: trial.orgId,
      creditAllowance: trial.creditAllowance,
      creditsUsed: standing.creditsUsed,
      creditsRemaining: standing.creditsRemaining,
      endedBySubscription: standing.endedBySubscription,
      createdAt: trial.createdAt,
      updatedAt: trial.updatedAt,
    };
  }
}
