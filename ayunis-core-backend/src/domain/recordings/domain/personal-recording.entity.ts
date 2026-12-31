import type { UUID } from 'crypto';
import type { ResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import {
  AbstractRecording,
  type AbstractRecordingParams,
} from './abstract-recording.entity';

export class PersonalRecording extends AbstractRecording {
  readonly userId: UUID;

  constructor(params: AbstractRecordingParams & { userId: UUID }) {
    super(params);
    this.userId = params.userId;
  }

  get owner(): ResourceOwnerRef {
    return { type: 'personal', userId: this.userId };
  }
}
