import { Transactional } from '@nestjs-cls/transactional';
import { AssertOrgActiveUseCase } from 'src/iam/orgs/application/use-cases/assert-org-active/assert-org-active.use-case';
import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue, type JobsOptions } from 'bullmq';
import type { UUID } from 'crypto';
import {
  DocumentProcessingPort,
  type DocumentProcessingJobData,
} from 'src/domain/sources/application/ports/document-processing.port';
import {
  BACKGROUND_JOB_PRIORITY,
  DOCUMENT_PROCESSING_QUEUE,
} from './document-processing.constants';
import { cancelQueueJob } from 'src/common/queue/bullmq-job.helpers';
import { DOCUMENT_JOB_OPTIONS } from 'src/domain/sources/application/models/document-job-retry.model';
import { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';

// A chat upload has no priority, so it overtakes the knowledge-base and
// skill uploads waiting ahead of it.
function queuePriorityOf(priority: OcrPriority | undefined): JobsOptions {
  return priority === OcrPriority.BACKGROUND
    ? { priority: BACKGROUND_JOB_PRIORITY }
    : {};
}

@Injectable()
export class DocumentProcessingProducer extends DocumentProcessingPort {
  private readonly logger = new Logger(DocumentProcessingProducer.name);

  constructor(
    private readonly orgAccess: AssertOrgActiveUseCase,
    @InjectQueue(DOCUMENT_PROCESSING_QUEUE)
    private readonly queue: Queue<DocumentProcessingJobData>,
  ) {
    super();
  }

  @Transactional()
  async enqueue(data: DocumentProcessingJobData): Promise<void> {
    await this.orgAccess.execute({ orgId: data.orgId, lockForLifecycle: true });
    this.logger.log(
      {
        sourceId: data.sourceId,
        fileName: data.fileName,
      },
      'Enqueuing document processing job',
    );

    await this.queue.add('process-document', data, {
      jobId: data.sourceId,
      ...DOCUMENT_JOB_OPTIONS,
      ...queuePriorityOf(data.priority),
    });
  }

  async cancelJob(sourceId: UUID): Promise<void> {
    await cancelQueueJob(this.queue, sourceId, this.logger);
  }
}
