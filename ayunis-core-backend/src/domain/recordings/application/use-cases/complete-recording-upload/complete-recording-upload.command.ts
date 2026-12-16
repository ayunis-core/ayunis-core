import type { UUID } from 'crypto';

export class CompleteRecordingUploadCommand {
  constructor(
    public readonly recordingId: UUID,
    public readonly uploadId: UUID,
    /** The first minutes' template; the built-in template's reserved id for it. */
    public readonly templateId: UUID,
  ) {}
}
