import type { UUID } from 'crypto';
import type { RecordingTemplateOwner } from 'src/domain/recording-templates/application/models/recording-template-owner.model';

export class SetRecordingTemplateDefaultCommand {
  constructor(
    public readonly owner: RecordingTemplateOwner,
    /** `BUILT_IN_RECORDING_TEMPLATE_ID` for the built-in template. */
    public readonly templateId: UUID,
  ) {}
}
