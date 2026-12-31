import { randomUUID, type UUID } from 'crypto';
import {
  isSameResourceOwner,
  type ResourceOwnerRef,
} from 'src/domain/ownership/domain/resource-owner';

export interface AbstractRecordingParams {
  id?: UUID;
  name: string;
  /** Whether the name is a placeholder that is still to be replaced. */
  namePending?: boolean;
  orgId: UUID;
  /** Null once the user who created the recording has been deleted. */
  createdByUserId: UUID | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export abstract class AbstractRecording {
  readonly id: UUID;
  name: string;
  namePending: boolean;
  readonly orgId: UUID;
  readonly createdByUserId: UUID | null;
  readonly createdAt: Date;
  updatedAt: Date;

  protected constructor(params: AbstractRecordingParams) {
    this.id = params.id ?? randomUUID();
    this.name = params.name;
    this.namePending = params.namePending ?? false;
    this.orgId = params.orgId;
    this.createdByUserId = params.createdByUserId;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  abstract get owner(): ResourceOwnerRef;

  isOwnedBy(owner: ResourceOwnerRef): boolean {
    return isSameResourceOwner(this.owner, owner);
  }

  rename(name: string): void {
    this.name = name;
    this.namePending = false;
    this.updatedAt = new Date();
  }
}
