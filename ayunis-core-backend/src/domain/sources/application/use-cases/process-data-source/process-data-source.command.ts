import type { Job } from 'bullmq';
import type { DataSourceProcessingJobData } from 'src/domain/sources/application/ports/data-source-processing.port';

export class ProcessDataSourceCommand {
  constructor(readonly job: Job<DataSourceProcessingJobData>) {}
}
