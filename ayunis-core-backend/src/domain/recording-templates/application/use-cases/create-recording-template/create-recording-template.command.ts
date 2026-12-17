import type { RecordingTemplateOwner } from 'src/domain/recording-templates/application/models/recording-template-owner.model';

export class CreateRecordingTemplateCommand {
  constructor(
    public readonly owner: RecordingTemplateOwner,
    public readonly name: string,
    public readonly instructions: string,
  ) {}
}
