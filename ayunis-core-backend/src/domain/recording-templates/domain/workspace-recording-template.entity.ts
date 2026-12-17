import type { UUID } from 'crypto';
import {
  AbstractRecordingTemplate,
  type AbstractRecordingTemplateParams,
} from './abstract-recording-template.entity';

export class WorkspaceRecordingTemplate extends AbstractRecordingTemplate {
  readonly workspaceId: UUID;

  constructor(params: AbstractRecordingTemplateParams & { workspaceId: UUID }) {
    super(params);
    this.workspaceId = params.workspaceId;
  }
}
