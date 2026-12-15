import type { CalendarDay } from 'src/common/types/calendar-day';
import { ApiProperty } from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { PaginationDto } from 'src/common/pagination/pagination.dto';
import { CertificateValidityStatus } from 'src/iam/academy-access/domain/value-objects/certificate-validity-status.enum';

export class OrgCertificateStatusResponseDto {
  @ApiProperty({ type: 'string', format: 'uuid' })
  userId: UUID;

  @ApiProperty({ type: 'string', example: 'Anna Admin' })
  name: string;

  @ApiProperty({ type: 'string', example: 'anna@example.com' })
  email: string;

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    nullable: true,
    description:
      'When the member last completed the training: the newer of their Academy completion and a recorded external training, or null with neither. Expiry and status follow this date.',
  })
  completedAt: Date | null;

  @ApiProperty({
    description:
      'True when `completedAt` is the recorded external training, not the Academy completion',
  })
  isExternal: boolean;

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    nullable: true,
    description:
      'When the member last completed the Academy itself, which is what the participation confirmation is issued for; null if never',
  })
  academyCompletedAt: Date | null;

  @ApiProperty({
    type: 'string',
    format: 'date',
    nullable: true,
    example: '2026-03-15',
    description:
      'Calendar day (UTC) of a recorded external training, or null if none is recorded',
  })
  externalTrainingCompletedOn: CalendarDay | null;

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    nullable: true,
    description:
      'When the certificate stops being valid. Only populated when the org requires annual renewal.',
  })
  expiresAt: Date | null;

  @ApiProperty({
    enum: CertificateValidityStatus,
    enumName: 'CertificateValidityStatus',
  })
  status: CertificateValidityStatus;
}

export class PaginatedOrgCertificateStatusesResponseDto {
  @ApiProperty({ type: [OrgCertificateStatusResponseDto] })
  data: OrgCertificateStatusResponseDto[];

  @ApiProperty({ type: PaginationDto })
  pagination: PaginationDto;
}
