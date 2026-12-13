import { Injectable } from '@nestjs/common';
import type { Paginated } from 'src/common/pagination';
import type { CreditRateOrg } from 'src/iam/credit-rates/application/models/credit-rate-org.model';
import type { CreditRateOverview } from 'src/iam/credit-rates/application/models/credit-rate-overview.model';
import type { OrgCreditRate } from 'src/iam/credit-rates/application/models/org-credit-rate.model';
import type { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import type { CreditRateOverviewResponseDto } from 'src/iam/credit-rates/presenters/http/dtos/credit-rate-overview-response.dto';
import type { CreditRateOrgsResponseDto } from 'src/iam/credit-rates/presenters/http/dtos/credit-rate-orgs-response.dto';
import type { CreditRateResponseDto } from 'src/iam/credit-rates/presenters/http/dtos/credit-rate-response.dto';
import type { OrgCreditRateResponseDto } from 'src/iam/credit-rates/presenters/http/dtos/org-credit-rate-response.dto';

@Injectable()
export class CreditRateDtoMapper {
  toDto(creditRate: CreditRate): CreditRateResponseDto {
    return {
      id: creditRate.id,
      name: creditRate.name,
      creditsPerEuro: creditRate.creditsPerEuro,
      isDefault: creditRate.isDefault,
    };
  }

  toOverviewDto({
    creditRate,
    orgCount,
  }: CreditRateOverview): CreditRateOverviewResponseDto {
    return { ...this.toDto(creditRate), orgCount };
  }

  toOrgDto({ creditRate }: OrgCreditRate): OrgCreditRateResponseDto {
    return { creditRate: creditRate && this.toDto(creditRate) };
  }

  toOrgsDto({
    data,
    limit,
    offset,
    total,
  }: Paginated<CreditRateOrg>): CreditRateOrgsResponseDto {
    return { data, pagination: { limit, offset, total } };
  }
}
