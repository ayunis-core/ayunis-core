import type { UUID } from 'crypto';
import type {
  ResourceOwner,
  TransferableResourceOwner,
} from 'src/domain/ownership/domain/resource-owner';
import type { AbstractRecordingParams } from './abstract-recording.entity';
import { OrgRecording } from './org-recording.entity';
import { PersonalRecording } from './personal-recording.entity';
import type { Recording, TransferableRecording } from './recording';
import { TeamRecording } from './team-recording.entity';
import { WorkspaceRecording } from './workspace-recording.entity';

export type RecordingOwner = ResourceOwner;

export type RecordingTransferOwner = TransferableResourceOwner;

/** The scopes a recording list can be requested for. */
export type RecordingListScope = Extract<
  RecordingOwner,
  { type: 'personal' | 'workspace' }
>;

/**
 * The recording with the given content owned by `owner`; a personal owner is
 * the acting user.
 */
export function recordingOwnedBy(
  owner: RecordingTransferOwner,
  params: AbstractRecordingParams,
  actingUserId: UUID,
): TransferableRecording;
export function recordingOwnedBy(
  owner: RecordingOwner,
  params: AbstractRecordingParams,
  actingUserId: UUID,
): Recording;
export function recordingOwnedBy(
  owner: RecordingOwner,
  params: AbstractRecordingParams,
  actingUserId: UUID,
): Recording {
  switch (owner.type) {
    case 'personal':
      return new PersonalRecording({ ...params, userId: actingUserId });
    case 'workspace':
      return new WorkspaceRecording({
        ...params,
        workspaceId: owner.workspaceId,
      });
    case 'team':
      return new TeamRecording({ ...params, teamId: owner.teamId });
    case 'org':
      return new OrgRecording(params);
  }
}

/** `recording` under its new owner; it keeps everything but `updatedAt`. */
export function recordingMovedTo(
  recording: TransferableRecording,
  owner: RecordingTransferOwner,
  actingUserId: UUID,
): TransferableRecording {
  return recordingOwnedBy(
    owner,
    {
      id: recording.id,
      name: recording.name,
      namePending: recording.namePending,
      orgId: recording.orgId,
      createdByUserId: recording.createdByUserId,
      createdAt: recording.createdAt,
    },
    actingUserId,
  );
}
