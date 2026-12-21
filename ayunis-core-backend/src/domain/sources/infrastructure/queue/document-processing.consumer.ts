import { ingestionConcurrency } from 'src/config/ingestion.config';
import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job, WaitingError } from 'bullmq';
import { setTimeout as sleep } from 'timers/promises';
import { ContextService } from 'src/common/context/services/context.service';
import type { DocumentProcessingJobData } from 'src/domain/sources/application/ports/document-processing.port';
import { AdmitOrgProcessingUseCase } from 'src/iam/orgs/application/use-cases/admit-org-processing/admit-org-processing.use-case';
import { AdmitOrgProcessingQuery } from 'src/iam/orgs/application/use-cases/admit-org-processing/admit-org-processing.query';
import { setJobContext } from './job-context';
import { DOCUMENT_PROCESSING_QUEUE } from './document-processing.constants';
import { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';

import { documentRetryDelayMs } from 'src/domain/sources/application/models/document-job-retry.model';
import { observeJob } from 'src/common/queue/job-telemetry';
import { ProcessDocumentUseCase } from 'src/domain/sources/application/use-cases/process-document/process-document.use-case';
import { ProcessDocumentCommand } from 'src/domain/sources/application/use-cases/process-document/process-document.command';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';

const PAUSE_AFTER_YIELD_MS = 2_000;

@Processor(DOCUMENT_PROCESSING_QUEUE, {
  concurrency: ingestionConcurrency('document'),
  settings: {
    backoffStrategy: (attemptsMade, _type, error) =>
      documentRetryDelayMs(attemptsMade, error),
  },
})
export class DocumentProcessingConsumer extends WorkerHost {
  private readonly logger = new Logger(DocumentProcessingConsumer.name);
  // Background jobs (knowledge-base, skill and recording uploads) occupy at
  // most all worker slots of the process but one, so a chat upload always
  // finds one. With a single slot there is nothing to keep free.
  private readonly backgroundShare = Math.max(
    1,
    ingestionConcurrency('document') - 1,
  );
  private backgroundJobs = 0;

  constructor(
    private readonly contextService: ContextService,
    private readonly admitOrgProcessing: AdmitOrgProcessingUseCase,
    private readonly processDocumentUseCase: ProcessDocumentUseCase,
  ) {
    super();
  }

  async process(
    job: Job<DocumentProcessingJobData>,
    token?: string,
  ): Promise<void> {
    if (job.data.priority !== OcrPriority.BACKGROUND)
      return this.processAdmitted(job);
    if (this.backgroundJobs >= this.backgroundShare)
      return this.yieldSlot(job, token);
    this.backgroundJobs++;
    try {
      await this.processAdmitted(job);
    } finally {
      this.backgroundJobs--;
    }
  }

  // The job goes back to the head of the waiting background jobs, without
  // spending an attempt, and holds no slot while it waits. The slot pauses
  // before it takes the next job, or it would cycle through the whole
  // background backlog: a free slot takes the next job at once. A chat
  // upload that comes meanwhile is taken after the pause, or by the first
  // background slot that frees up.
  private async yieldSlot(
    job: Job<DocumentProcessingJobData>,
    token?: string,
  ): Promise<never> {
    await job.moveToWait(token);
    await sleep(PAUSE_AFTER_YIELD_MS);
    throw new WaitingError();
  }

  private async processAdmitted(
    job: Job<DocumentProcessingJobData>,
  ): Promise<void> {
    const { sourceId, fileName } = job.data;
    this.logger.log(
      {
        sourceId,
        fileName,
        jobId: job.id,
      },
      'Processing document',
    );
    return observeJob(
      job,
      () => this.processDocument(job),
      job.data.priority === OcrPriority.BACKGROUND
        ? OcrPriority.BACKGROUND
        : OcrPriority.INTERACTIVE,
    );
  }

  private async processDocument(
    job: Job<DocumentProcessingJobData>,
  ): Promise<void> {
    const { orgId, userId } = job.data;

    await this.contextService.run(async () => {
      setJobContext(this.contextService, orgId, userId);
      if (!(await this.isAdmitted(job))) return;
      const { failure } = await this.processDocumentUseCase.execute(
        new ProcessDocumentCommand({
          job,
          document: job.data,
          attribution: Attribution.user(userId),
        }),
      );
      if (failure) throw failure;
    });
  }

  private async isAdmitted(
    job: Job<DocumentProcessingJobData>,
  ): Promise<boolean> {
    const admitted = await this.admitOrgProcessing.execute(
      new AdmitOrgProcessingQuery(job.data.orgId),
    );
    if (!admitted) {
      this.logger.warn(
        { jobId: job.id, orgId: job.data.orgId },
        'Organisation deleted',
      );
    }
    return admitted;
  }
}
