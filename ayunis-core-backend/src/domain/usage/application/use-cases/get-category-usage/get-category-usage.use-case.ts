import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UsageRepository } from 'src/domain/usage/application/ports/usage.repository.port';
import { UnexpectedUsageError } from 'src/domain/usage/application/usage.errors';
import { validateOptionalDateRange } from 'src/domain/usage/application/util/usage.util';
import type { CategoryUsage } from 'src/domain/usage/domain/category-usage.entity';
import { GetCategoryUsageQuery } from './get-category-usage.query';

@Injectable()
export class GetCategoryUsageUseCase {
  private readonly logger = new Logger(GetCategoryUsageUseCase.name);

  constructor(private readonly usageRepository: UsageRepository) {}

  @HandleUnexpectedErrors(UnexpectedUsageError)
  async execute(query: GetCategoryUsageQuery): Promise<CategoryUsage[]> {
    validateOptionalDateRange(query.startDate, query.endDate);

    this.logger.log(
      {
        organizationId: query.organizationId,
        startDate: query.startDate?.toISOString(),
        endDate: query.endDate?.toISOString(),
      },
      'Getting category usage',
    );

    return await this.usageRepository.getCategoryUsage({
      organizationId: query.organizationId,
      startDate: query.startDate,
      endDate: query.endDate,
    });
  }
}
