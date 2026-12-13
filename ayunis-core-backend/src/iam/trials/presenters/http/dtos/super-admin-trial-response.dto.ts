import { ApiProperty } from '@nestjs/swagger';
import { UUID } from 'crypto';

export class SuperAdminTrialResponseDto {
  @ApiProperty({
    description: 'Trial unique identifier',
    format: 'uuid',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: UUID;

  @ApiProperty({
    description: 'Organization ID associated with this trial',
    format: 'uuid',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  orgId: UUID;

  @ApiProperty({
    description: 'One-time credit allowance of the trial',
    example: 15000000,
    minimum: 0,
  })
  creditAllowance: number;

  @ApiProperty({
    description:
      'Credits the organization used since counting started, up to when a subscription ended the trial',
    example: 1250000.5,
    minimum: 0,
  })
  creditsUsed: number;

  @ApiProperty({
    description:
      'Credits left in the trial; 0 once a subscription ended the trial',
    example: 13749999.5,
    minimum: 0,
  })
  creditsRemaining: number;

  @ApiProperty({
    description:
      'Whether the trial ended because a subscription of the organization started. Such a trial never resumes.',
    example: false,
  })
  endedBySubscription: boolean;

  @ApiProperty({
    description: 'Date when the trial was created',
    example: '2024-01-15T10:30:00Z',
    type: Date,
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Date when the trial was last updated',
    example: '2024-01-15T10:30:00Z',
    type: Date,
  })
  updatedAt: Date;
}

export class SuperAdminTrialResponseDtoNullable {
  @ApiProperty({
    description: 'Trial',
    type: SuperAdminTrialResponseDto,
    required: false,
  })
  trial?: SuperAdminTrialResponseDto;
}
