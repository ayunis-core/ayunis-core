import type { UUID } from 'crypto';
import {
  AbstractRecordingTemplate,
  type AbstractRecordingTemplateParams,
} from './abstract-recording-template.entity';

export class TeamRecordingTemplate extends AbstractRecordingTemplate {
  readonly teamId: UUID;

  constructor(params: AbstractRecordingTemplateParams & { teamId: UUID }) {
    super(params);
    this.teamId = params.teamId;
  }
}
