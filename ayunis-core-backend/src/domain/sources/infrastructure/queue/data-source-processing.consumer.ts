import { ingestionConcurrency } from 'src/config/ingestion.config';
import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { ContextService } from 'src/common/context/services/context.service';
import type { DataSourceProcessingJobData } from 'src/domain/sources/application/ports/data-source-processing.port';
import { ProcessDataSourceCommand } from 'src/domain/sources/application/use-cases/process-data-source/process-data-source.command';
import { ProcessDataSourceUseCase } from 'src/domain/sources/application/use-cases/process-data-source/process-data-source.use-case';
import { AdmitOrgProcessingUseCase } from 'src/iam/orgs/application/use-cases/admit-org-processing/admit-org-processing.use-case';
import { AdmitOrgProcessingQuery } from 'src/iam/orgs/application/use-cases/admit-org-processing/admit-org-processing.query';
import { setJobContext } from './job-context';
import { DATA_SOURCE_PROCESSING_QUEUE } from './data-source-processing.constants';
import { observeJob } from 'src/common/queue/job-telemetry';

@Processor(DATA_SOURCE_PROCESSING_QUEUE, {
  concurrency: ingestionConcurrency('dataSource'),
})
export class DataSourceProcessingConsumer extends WorkerHost {
  private readonly logger = new Logger(DataSourceProcessingConsumer.name);

  constructor(
    private readonly contextService: ContextService,
    private readonly admitOrgProcessing: AdmitOrgProcessingUseCase,
    private readonly processDataSource: ProcessDataSourceUseCase,
  ) {
    super();
  }

  async process(job: Job<DataSourceProcessingJobData>): Promise<void> {
    this.logger.log(
      {
        fileName: job.data.fileName,
        jobId: job.id,
        targetCount: job.data.targets.length,
      },
      'Processing data source file',
    );
    await observeJob(job, () =>
      this.contextService.run(() => this.processJob(job)),
    );
  }

  private async processJob(
    job: Job<DataSourceProcessingJobData>,
  ): Promise<void> {
    const { orgId, userId } = job.data;
    setJobContext(this.contextService, orgId, userId);
    if (
      !(await this.admitOrgProcessing.execute(
        new AdmitOrgProcessingQuery(orgId),
      ))
    ) {
      this.logger.warn({ jobId: job.id, orgId }, 'Organisation deleted');
      return;
    }
    const { failure } = await this.processDataSource.execute(
      new ProcessDataSourceCommand(job),
    );
    if (failure) throw failure;
  }
}
