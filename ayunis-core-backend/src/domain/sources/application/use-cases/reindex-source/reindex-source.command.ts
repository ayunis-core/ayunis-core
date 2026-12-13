import type { Job } from 'bullmq';
import type { SourceReindexJobData } from 'src/domain/sources/application/ports/source-reindex-processing.port';

export class ReindexSourceCommand {
  constructor(readonly job: Job<SourceReindexJobData>) {}
}
