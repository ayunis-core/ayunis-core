import {
  AbstractRecordingTemplate,
  type AbstractRecordingTemplateParams,
} from './abstract-recording-template.entity';

/** Owned by the organization it belongs to (`orgId`). */
export class OrgRecordingTemplate extends AbstractRecordingTemplate {
  constructor(params: AbstractRecordingTemplateParams) {
    super(params);
  }
}
