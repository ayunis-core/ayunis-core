import type { UUID } from 'crypto';

export class UpdateRecordingTemplateCommand {
  constructor(
    public readonly templateId: UUID,
    public readonly name: string,
    public readonly instructions: string,
  ) {}
}
