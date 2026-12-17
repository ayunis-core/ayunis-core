import type { RecordingTemplateListScope } from 'src/domain/recording-templates/application/models/recording-template-owner.model';

export class ListRecordingTemplatesQuery {
  constructor(public readonly scope: RecordingTemplateListScope) {}
}
