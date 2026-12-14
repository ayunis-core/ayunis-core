import type { UUID } from 'crypto';
import type { CalendarDay } from 'src/common/types/calendar-day';
import type { CertificateValidityStatus } from 'src/iam/academy-access/domain/value-objects/certificate-validity-status.enum';

export interface OrgCertificateStatus {
  readonly userId: UUID;
  readonly name: string;
  readonly email: string;
  /** The newer of the Academy completion and the external training; expiry and status follow it. */
  readonly completedAt: Date | null;
  /** True when `completedAt` is the external training, not the Academy completion. */
  readonly isExternal: boolean;
  readonly academyCompletedAt: Date | null;
  readonly externalTrainingCompletedOn: CalendarDay | null;
  readonly expiresAt: Date | null;
  readonly status: CertificateValidityStatus;
}
