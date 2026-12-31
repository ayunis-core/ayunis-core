import type { ResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import {
  AbstractRecording,
  type AbstractRecordingParams,
} from './abstract-recording.entity';

/** Owned by the organization it belongs to (`orgId`). */
export class OrgRecording extends AbstractRecording {
  constructor(params: AbstractRecordingParams) {
    super(params);
  }

  get owner(): ResourceOwnerRef {
    return { type: 'org', orgId: this.orgId };
  }
}
