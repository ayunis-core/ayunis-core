import type { UUID } from 'crypto';

export class RenameRecordingSpeakerCommand {
  constructor(
    public readonly recordingId: UUID,
    public readonly label: string,
    /** Null restores "Speaker N". */
    public readonly name: string | null,
  ) {}
}
