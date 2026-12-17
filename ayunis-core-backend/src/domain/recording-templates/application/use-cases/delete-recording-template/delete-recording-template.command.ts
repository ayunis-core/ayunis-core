import type { UUID } from 'crypto';

export class DeleteRecordingTemplateCommand {
  constructor(public readonly templateId: UUID) {}
}
