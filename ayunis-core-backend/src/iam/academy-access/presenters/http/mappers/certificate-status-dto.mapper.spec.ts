import { randomUUID } from 'crypto';
import { Paginated } from 'src/common/pagination/paginated.entity';
import { CalendarDay } from 'src/common/types/calendar-day';
import type { OrgCertificateStatus } from 'src/iam/academy-access/application/models/org-certificate-status.model';
import { CertificateValidityStatus } from 'src/iam/academy-access/domain/value-objects/certificate-validity-status.enum';
import { CertificateStatusDtoMapper } from './certificate-status-dto.mapper';

describe('CertificateStatusDtoMapper', () => {
  const mapper = new CertificateStatusDtoMapper();
  const completedAt = new Date('2026-11-20T00:00:00.000Z');
  const entry: OrgCertificateStatus = {
    userId: randomUUID(),
    name: 'Anna Schmidt',
    email: 'anna@example.com',
    completedAt,
    isExternal: true,
    academyCompletedAt: null,
    externalTrainingCompletedOn: CalendarDay.parse('2026-11-20'),
    expiresAt: new Date('2027-11-20T00:00:00.000Z'),
    status: CertificateValidityStatus.VALID,
  };

  it('answers the page with its rows in order and its paging figures', () => {
    const dto = mapper.pageToDto(
      new Paginated({ data: [entry], limit: 25, offset: 50, total: 51 }),
    );

    expect(dto).toEqual({
      data: [entry],
      pagination: { limit: 25, offset: 50, total: 51 },
    });
  });
});
