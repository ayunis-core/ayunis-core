import type { UsageCategory } from './value-objects/usage-category.enum';
import type { TimeSeriesPoint } from './time-series-point.entity';

export class CategoryUsage {
  public readonly category: UsageCategory;
  public readonly credits: number;
  public readonly timeSeriesData: TimeSeriesPoint[];

  constructor(params: {
    category: UsageCategory;
    credits: number;
    timeSeriesData: TimeSeriesPoint[];
  }) {
    this.category = params.category;
    this.credits = params.credits;
    this.timeSeriesData = params.timeSeriesData;
  }
}
