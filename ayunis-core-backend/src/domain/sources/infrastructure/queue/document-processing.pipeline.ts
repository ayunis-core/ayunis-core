import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';
import type { DocumentToProcess } from 'src/domain/sources/application/models/document-to-process';
import { ProcessDocumentCommand } from 'src/domain/sources/application/use-cases/process-document/process-document.command';
import { ProcessDocumentUseCase } from 'src/domain/sources/application/use-cases/process-document/process-document.use-case';
import type { Attribution } from 'src/domain/usage/domain/value-objects/attribution';

/**
 * `ProcessDocumentUseCase` for the knowledge-base sync's synced-file
 * consumer, until it runs the use case itself (AYC-2532): the job fails with
 * the failure the use case hands back.
 */
@Injectable()
export class DocumentProcessingPipeline {
  constructor(private readonly processDocument: ProcessDocumentUseCase) {}

  async process(
    job: Job,
    document: DocumentToProcess,
    attribution: Attribution | null,
  ): Promise<void> {
    const { failure } = await this.processDocument.execute(
      new ProcessDocumentCommand({ job, document, attribution }),
    );
    if (failure) throw failure;
  }
}
