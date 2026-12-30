import { ApiProperty } from '@nestjs/swagger';
import { SetupTokenStatus } from 'src/domain/environments/domain/setup-token-status.enum';
import { EnvironmentAssignmentsDto } from './environment-assignments.dto';
import { EnvironmentConfirmationsDto } from './environment-confirmations.dto';
import { EnvironmentManifestDto } from './environment-manifest.dto';

export class EnvironmentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      "The description taken from the environment's AGENTS.md while `description` is empty; null without AGENTS.md.",
  })
  descriptionFromInstructions: string | null;

  @ApiProperty({ type: String, nullable: true })
  instructions: string | null;

  @ApiProperty({ type: EnvironmentAssignmentsDto })
  assignments: EnvironmentAssignmentsDto;

  @ApiProperty({ type: EnvironmentConfirmationsDto })
  confirmations: EnvironmentConfirmationsDto;

  @ApiProperty({
    enum: SetupTokenStatus,
    enumName: 'EnvironmentSetupTokenStatus',
    description:
      'none: no setup token is waiting to be used (never issued or already used).',
  })
  setupTokenStatus: SetupTokenStatus;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  setupTokenExpiresAt: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'When a runner was last connected; null if never.',
  })
  lastSeenAt: string | null;

  @ApiProperty({
    description:
      'A runner is connected: it polls now or did less than a minute ago.',
  })
  online: boolean;

  @ApiProperty({
    description:
      'A runner holds a valid credential. Disconnecting the environment revokes it.',
  })
  hasCredential: boolean;

  @ApiProperty({
    type: EnvironmentManifestDto,
    nullable: true,
    description:
      'What the environment offered when it last connected; null until it has connected.',
  })
  manifest: EnvironmentManifestDto | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: string;
}

export class EnvironmentWithSetupTokenResponseDto {
  @ApiProperty({ type: EnvironmentResponseDto })
  environment: EnvironmentResponseDto;

  @ApiProperty({
    description:
      'The setup token. Returned only in this response; valid for 24 hours and for one use.',
  })
  setupToken: string;
}
