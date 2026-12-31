import type { UUID } from 'crypto';
import type { ResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import {
  AbstractRecording,
  type AbstractRecordingParams,
} from './abstract-recording.entity';

export class WorkspaceRecording extends AbstractRecording {
  readonly workspaceId: UUID;

  constructor(params: AbstractRecordingParams & { workspaceId: UUID }) {
    super(params);
    this.workspaceId = params.workspaceId;
  }

  get owner(): ResourceOwnerRef {
    return { type: 'workspace', workspaceId: this.workspaceId };
  }
}
