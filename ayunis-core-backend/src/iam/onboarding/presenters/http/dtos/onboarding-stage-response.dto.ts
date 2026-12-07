import { ApiProperty } from '@nestjs/swagger';
import { UUID } from 'crypto';
import { OnboardingStage } from 'src/iam/onboarding/domain/value-objects/onboarding-stage.enum';

export class OnboardingStageResponseDto {
  @ApiProperty({
    description:
      'The onboarding to show the user, or null when none applies (including while memory is disabled)',
    enum: OnboardingStage,
    enumName: 'OnboardingStage',
    nullable: true,
    example: OnboardingStage.PROFILE,
  })
  stage: OnboardingStage | null;

  @ApiProperty({
    description:
      'The permitted model a welcome or profile chat should use; null for every other stage',
    type: String,
    format: 'uuid',
    nullable: true,
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  modelId: UUID | null;

  @ApiProperty({
    description:
      "The name of the user's organization for the welcome; null for every other stage",
    type: String,
    nullable: true,
    example: 'Stadt Musterstadt',
  })
  orgName: string | null;

  @ApiProperty({
    description:
      "Whether the welcome starts with the organization's setup (models, memory): the user is an admin and no admin has finished it yet. Always false outside the welcome stage",
    example: false,
  })
  orgSetup: boolean;
}
