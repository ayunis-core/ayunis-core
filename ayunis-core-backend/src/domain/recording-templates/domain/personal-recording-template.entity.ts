import type { UUID } from 'crypto';
import {
  AbstractRecordingTemplate,
  type AbstractRecordingTemplateParams,
} from './abstract-recording-template.entity';

export class PersonalRecordingTemplate extends AbstractRecordingTemplate {
  readonly userId: UUID;

  constructor(params: AbstractRecordingTemplateParams & { userId: UUID }) {
    super(params);
    this.userId = params.userId;
  }
}
