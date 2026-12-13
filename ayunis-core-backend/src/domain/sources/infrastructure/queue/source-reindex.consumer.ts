import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { ingestionConcurrency } from 'src/config/ingestion.config';
import { ContextService } from 'src/common/context/services/context.service';
import { AdmitOrgProcessingQuery } from 'src/iam/orgs/application/use-cases/admit-org-processing/admit-org-processing.query';
import { AdmitOrgProcessingUseCase } from 'src/iam/orgs/application/use-cases/admit-org-processing/admit-org-processing.use-case';
import type { SourceReindexJobData } from 'src/domain/sources/application/ports/source-reindex-processing.port';
import { ReindexSourceCommand } from 'src/domain/sources/application/use-cases/reindex-source/reindex-source.command';
import { ReindexSourceUseCase } from 'src/domain/sources/application/use-cases/reindex-source/reindex-source.use-case';
import { SOURCE_REINDEX_QUEUE } from './source-reindex.constants';
import { observeJob } from 'src/common/queue/job-telemetry';

@Processor(SOURCE_REINDEX_QUEUE, {
  concurrency: ingestionConcurrency('reindex'),
})
export class SourceReindexConsumer extends WorkerHost {
  private readonly logger = new Logger(SourceReindexConsumer.name);

  constructor(
    private readonly contextService: ContextService,
    private readonly admitOrgProcessing: AdmitOrgProcessingUseCase,
    private readonly reindexSource: ReindexSourceUseCase,
  ) {
    super();
  }

  async process(job: Job<SourceReindexJobData>): Promise<void> {
    const { sourceId, orgId } = job.data;
    this.logger.log({ jobId: job.id, sourceId, orgId }, 'Re-indexing source');
    await observeJob(job, () =>
      this.contextService.run(async () => {
        this.contextService.set('orgId', orgId);
        if (
          !(await this.admitOrgProcessing.execute(
            new AdmitOrgProcessingQuery(orgId),
          ))
        ) {
          this.logger.warn({ jobId: job.id, orgId }, 'Organisation deleted');
          return;
        }
        const { failure } = await this.reindexSource.execute(
          new ReindexSourceCommand(job),
        );
        if (failure) throw failure;
      }),
    );
  }
}
