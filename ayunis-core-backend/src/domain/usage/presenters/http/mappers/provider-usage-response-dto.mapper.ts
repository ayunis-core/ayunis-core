import { Injectable } from '@nestjs/common';
import { ProviderUsage } from 'src/domain/usage/domain/provider-usage.entity';
import { TimeSeriesPoint } from 'src/domain/usage/domain/time-series-point.entity';
import {
  ProviderUsageResponseDto,
  ProviderUsageDto,
  TimeSeriesPointDto,
} from 'src/domain/usage/presenters/http/dtos/provider-usage-response.dto';

@Injectable()
export class ProviderUsageResponseDtoMapper {
  toDto(providerUsage: ProviderUsage[]): ProviderUsageResponseDto {
    return {
      providers: providerUsage.map((provider) => this.toProviderDto(provider)),
    };
  }

  private toProviderDto(provider: ProviderUsage): ProviderUsageDto {
    return {
      provider: provider.provider,
      credits: provider.credits,
      requests: provider.requests,
      percentage: provider.percentage,
      timeSeriesData: provider.timeSeriesData.map((point) =>
        this.toTimeSeriesDto(point),
      ),
    };
  }

  private toTimeSeriesDto(point: TimeSeriesPoint): TimeSeriesPointDto {
    return {
      date: point.date,
      credits: point.credits,
      requests: point.requests,
    };
  }
}
