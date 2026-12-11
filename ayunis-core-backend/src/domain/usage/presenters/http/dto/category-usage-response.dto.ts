import { ApiProperty } from '@nestjs/swagger';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';

export class CategoryCreditsDto {
  @ApiProperty({ enum: UsageCategory, enumName: 'UsageCategory' })
  category: UsageCategory;

  @ApiProperty({ description: 'Credits consumed in this category' })
  credits: number;
}

export class CategoryValuesDto {
  @ApiProperty({ description: 'Credits for chat' })
  chat: number;

  @ApiProperty({ description: 'Credits for recordings' })
  recordings: number;

  @ApiProperty({ description: 'Credits for document processing' })
  document_processing: number;

  @ApiProperty({ description: 'Credits for the OpenAI-compatible API' })
  api: number;
}

export class CategoryTimeSeriesRowDto {
  @ApiProperty({
    description: 'Date of the data point',
    type: String,
    format: 'date-time',
  })
  date: Date;

  @ApiProperty({
    description: 'Credits per category for this date',
    type: CategoryValuesDto,
  })
  values: CategoryValuesDto;
}

export class CategoryUsageResponseDto {
  @ApiProperty({
    description: 'Credits per category in the period, one entry per category',
    type: [CategoryCreditsDto],
  })
  categories: CategoryCreditsDto[];

  @ApiProperty({
    description:
      'Days with usage in the period, with the credits of every category',
    type: [CategoryTimeSeriesRowDto],
  })
  timeSeries: CategoryTimeSeriesRowDto[];
}
