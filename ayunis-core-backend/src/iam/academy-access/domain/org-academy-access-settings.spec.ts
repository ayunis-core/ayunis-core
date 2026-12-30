import { randomUUID } from 'crypto';
import { resolveCertificateValidityStatus } from 'src/iam/academy-access/testing/certificate-validity-status-reference';
import { OrgAcademyAccessSettings } from './org-academy-access-settings.entity';
import { AcademyAccessMode } from './value-objects/academy-access-mode.enum';
import { CertificateValidityStatus } from './value-objects/certificate-validity-status.enum';

const NOW = new Date('2026-06-01T12:00:00.000Z');

it.each([
  { msUntilExpiry: -1, allowed: false },
  { msUntilExpiry: 0, allowed: false },
  { msUntilExpiry: 1, allowed: true },
])(
  'gates an annual member $msUntilExpiry ms before expiry as the admin overview reports them',
  ({ msUntilExpiry, allowed }) => {
    const settings = new OrgAcademyAccessSettings({
      orgId: randomUUID(),
      mode: AcademyAccessMode.REQUIRED_ANNUALLY,
    });
    const completion = {
      completedAt: new Date('2025-06-01T12:00:00.000Z'),
      expiresAt: new Date(NOW.getTime() + msUntilExpiry),
    };

    expect(settings.evaluateCompletion(completion, NOW).allowed).toBe(allowed);
    expect(
      resolveCertificateValidityStatus({ ...completion, now: NOW }) !==
        CertificateValidityStatus.EXPIRED,
    ).toBe(allowed);
  },
);
