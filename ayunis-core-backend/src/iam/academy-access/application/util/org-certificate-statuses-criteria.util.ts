import { ACADEMY_COMPLETION_VALIDITY_MONTHS } from 'src/domain/academy/domain/academy-completion.entity';
import type {
  OrgCertificateStatusesCriteria,
  OrgCertificateStatusesFilter,
} from 'src/iam/academy-access/application/ports/org-certificate-statuses.repository.port';
import type { OrgAcademyAccessSettings } from 'src/iam/academy-access/domain/org-academy-access-settings.entity';
import { expiringSoonUntil } from 'src/iam/academy-access/domain/value-objects/certificate-status-urgency';

export function buildOrgCertificateStatusesCriteria(
  filter: OrgCertificateStatusesFilter,
  settings: OrgAcademyAccessSettings,
  now: Date,
): OrgCertificateStatusesCriteria {
  return {
    ...filter,
    renewalRequired: settings.requiresRenewal(),
    validityMonths: ACADEMY_COMPLETION_VALIDITY_MONTHS,
    now,
    expiringSoonUntil: expiringSoonUntil(now),
  };
}
