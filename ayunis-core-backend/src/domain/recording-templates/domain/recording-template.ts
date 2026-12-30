import type { UUID } from 'crypto';
import type { OrgRecordingTemplate } from './org-recording-template.entity';
import type { PersonalRecordingTemplate } from './personal-recording-template.entity';
import type { TeamRecordingTemplate } from './team-recording-template.entity';
import { WorkspaceRecordingTemplate } from './workspace-recording-template.entity';

export type RecordingTemplate =
  | PersonalRecordingTemplate
  | WorkspaceRecordingTemplate
  | TeamRecordingTemplate
  | OrgRecordingTemplate;

/**
 * Whether a meeting's minutes may be generated from a template the user can
 * read: a workspace template only for meetings of that workspace, every other
 * one for any meeting. `workspaceId` is null for a meeting outside workspaces.
 */
export function isUsableForRecording(
  template: RecordingTemplate,
  workspaceId: UUID | null,
): boolean {
  return (
    !(template instanceof WorkspaceRecordingTemplate) ||
    template.workspaceId === workspaceId
  );
}
