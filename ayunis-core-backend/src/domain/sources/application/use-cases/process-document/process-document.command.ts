import type { Job } from 'bullmq';
import type { DocumentToProcess } from 'src/domain/sources/application/models/document-to-process.model';
import type { Attribution } from 'src/domain/usage/domain/value-objects/attribution';

export class ProcessDocumentCommand {
  readonly job: Job;
  readonly document: DocumentToProcess;
  /**
   * Whom the job's paid provider calls are attributed to; with `null` they
   * are not billed.
   */
  readonly attribution: Attribution | null;

  constructor(params: {
    job: Job;
    document: DocumentToProcess;
    attribution: Attribution | null;
  }) {
    this.job = params.job;
    this.document = params.document;
    this.attribution = params.attribution;
  }
}
