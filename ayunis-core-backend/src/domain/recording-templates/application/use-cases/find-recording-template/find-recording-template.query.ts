import type { UUID } from 'crypto';

export class FindRecordingTemplateQuery {
  constructor(public readonly id: UUID) {}
}
