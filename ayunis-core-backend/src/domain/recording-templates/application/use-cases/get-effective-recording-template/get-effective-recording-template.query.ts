import type { RecordingTemplateOwner } from 'src/domain/recording-templates/application/models/recording-template-owner.model';

export class GetEffectiveRecordingTemplateQuery {
  /** The owner of the meeting about to be created. */
  constructor(public readonly owner: RecordingTemplateOwner) {}
}
