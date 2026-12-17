import type { UUID } from 'crypto';

export class FindUsableRecordingTemplateQuery {
  constructor(
    public readonly templateId: UUID,
    /** The workspace of the meeting the minutes are for; null outside workspaces. */
    public readonly recordingWorkspaceId: UUID | null,
  ) {}
}
