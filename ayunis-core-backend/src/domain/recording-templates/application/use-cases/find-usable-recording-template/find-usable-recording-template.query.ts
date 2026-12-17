import type { UUID } from 'crypto';

export class FindUsableRecordingTemplateQuery {
  /**
   * Whether the template stays locked until the ambient transaction ends.
   * Without a transaction (a check ahead of the minutes, e.g. before an
   * upload), it must be false.
   */
  public readonly lock: boolean;

  constructor(
    public readonly templateId: UUID,
    /** The workspace of the meeting the minutes are for; null outside workspaces. */
    public readonly recordingWorkspaceId: UUID | null,
    options: { lock?: boolean } = {},
  ) {
    this.lock = options.lock ?? true;
  }
}
