import { Injectable } from '@nestjs/common';
import type { Paginated } from 'src/common/pagination/paginated.entity';
import type { OrgCertificateStatus } from 'src/iam/academy-access/application/models/org-certificate-status.model';
import { PaginatedOrgCertificateStatusesResponseDto } from 'src/iam/academy-access/presenters/http/dtos/org-certificate-status-response.dto';

@Injectable()
export class CertificateStatusDtoMapper {
  pageToDto(
    page: Paginated<OrgCertificateStatus>,
  ): PaginatedOrgCertificateStatusesResponseDto {
    const dto = new PaginatedOrgCertificateStatusesResponseDto();
    dto.data = page.data;
    dto.pagination = {
      limit: page.limit,
      offset: page.offset,
      total: page.total,
    };
    return dto;
  }
}
