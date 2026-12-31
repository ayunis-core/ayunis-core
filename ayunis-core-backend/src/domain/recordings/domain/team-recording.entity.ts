import type { UUID } from 'crypto';
import type { ResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import {
  AbstractRecording,
  type AbstractRecordingParams,
} from './abstract-recording.entity';

export class TeamRecording extends AbstractRecording {
  readonly teamId: UUID;

  constructor(params: AbstractRecordingParams & { teamId: UUID }) {
    super(params);
    this.teamId = params.teamId;
  }

  get owner(): ResourceOwnerRef {
    return { type: 'team', teamId: this.teamId };
  }
}
