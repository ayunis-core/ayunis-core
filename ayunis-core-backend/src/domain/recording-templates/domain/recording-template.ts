import type { OrgRecordingTemplate } from './org-recording-template.entity';
import type { PersonalRecordingTemplate } from './personal-recording-template.entity';
import type { TeamRecordingTemplate } from './team-recording-template.entity';
import type { WorkspaceRecordingTemplate } from './workspace-recording-template.entity';

export type RecordingTemplate =
  | PersonalRecordingTemplate
  | WorkspaceRecordingTemplate
  | TeamRecordingTemplate
  | OrgRecordingTemplate;
