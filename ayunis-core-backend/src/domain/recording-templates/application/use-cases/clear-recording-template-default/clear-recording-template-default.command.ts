import type { RecordingTemplateOwner } from 'src/domain/recording-templates/application/models/recording-template-owner.model';

export class ClearRecordingTemplateDefaultCommand {
  constructor(public readonly owner: RecordingTemplateOwner) {}
}
